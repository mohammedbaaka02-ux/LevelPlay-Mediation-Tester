package com.example.mediationtester

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.example.mediationtester.databinding.ActivityMainBinding
import com.unity3d.mediation.LevelPlay
import com.unity3d.mediation.LevelPlayAdError
import com.unity3d.mediation.LevelPlayAdInfo
import com.unity3d.mediation.LevelPlayAdSize
import com.unity3d.mediation.LevelPlayConfiguration
import com.unity3d.mediation.LevelPlayInitError
import com.unity3d.mediation.LevelPlayInitListener
import com.unity3d.mediation.LevelPlayInitRequest
import com.unity3d.mediation.banner.LevelPlayBannerAdView
import com.unity3d.mediation.banner.LevelPlayBannerAdViewListener
import com.unity3d.mediation.impression.LevelPlayImpressionData
import com.unity3d.mediation.impression.LevelPlayImpressionDataListener
import com.unity3d.mediation.interstitial.LevelPlayInterstitialAd
import com.unity3d.mediation.interstitial.LevelPlayInterstitialAdListener
import com.unity3d.mediation.rewarded.LevelPlayReward
import com.unity3d.mediation.rewarded.LevelPlayRewardedAd
import com.unity3d.mediation.rewarded.LevelPlayRewardedAdListener
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import kotlin.math.min

class MainActivity : AppCompatActivity() {

    companion object {
        // Google Drive file ID for the remote JSON config (shared as "Anyone with the link")
        const val DRIVE_FILE_ID = "1e5iMwzFzUzFzur-4_yu7MJ6Ba-_V7834"

        private const val PREFS_NAME = "levelplay_tester_prefs"
        private const val KEY_CACHED_CONFIG_JSON = "cached_config_json"

        private const val CONNECT_TIMEOUT_MS = 12_000
        private const val READ_TIMEOUT_MS = 12_000
        private const val MAX_REDIRECTS = 5

        // Exponential retry backoff parameters (never retries in a tight loop)
        private const val INITIAL_RETRY_DELAY_MS = 2_000L
        private const val MAX_RETRY_DELAY_MS = 60_000L
        private const val MAX_RETRY_ATTEMPTS = 5

        private fun buildDriveUrl(fileId: String): String =
            "https://drive.google.com/uc?export=download&id=$fileId"
    }

    private data class RemoteConfig(
        val providerAds: String,
        val appKey: String,
        val bannerAdUnitId: String,
        val interstitialAdUnitId: String,
        val rewardedAdUnitId: String,
        val bannerEnabled: Boolean,
        val interstitialEnabled: Boolean,
        val rewardedEnabled: Boolean,
        val bannerPosition: BannerPosition,
        val bannerPlacement: String,
        val interstitialPlacement: String,
        val rewardedPlacement: String
    ) {
        enum class BannerPosition { TOP, BOTTOM }

        fun idsDifferFrom(other: RemoteConfig): Boolean =
            appKey != other.appKey ||
                bannerAdUnitId != other.bannerAdUnitId ||
                interstitialAdUnitId != other.interstitialAdUnitId ||
                rewardedAdUnitId != other.rewardedAdUnitId
    }

    private sealed class ConfigParseResult {
        data class Valid(val config: RemoteConfig, val warnings: List<String>) : ConfigParseResult()
        data class Invalid(val reason: String) : ConfigParseResult()
    }

    private lateinit var binding: ActivityMainBinding
    private val mainHandler = Handler(Looper.getMainLooper())
    private val networkExecutor = Executors.newSingleThreadExecutor()
    private val timeFormat = SimpleDateFormat("HH:mm:ss.SSS", Locale.US)

    private var activeConfig: RemoteConfig? = null
    private var initializedConfigIds: RemoteConfig? = null
    private var configSourceLabel: String = "none"
    private var sdkStateLabel: String = "not initialized"
    private var restartRequired: Boolean = false
    private var isSdkInitializing: Boolean = false
    private var isSdkInitialized: Boolean = false
    private var hasLoadedAnyAdThisSession: Boolean = false

    // LevelPlay 9.x Ad Unit objects (created lazily after init success)
    private var bannerAdView: LevelPlayBannerAdView? = null
    private var interstitialAd: LevelPlayInterstitialAd? = null
    private var rewardedAd: LevelPlayRewardedAd? = null

    private var isBannerShown: Boolean = false
    private var isInterstitialReady: Boolean = false
    private var isRewardedReady: Boolean = false

    // Exponential backoff tracking per ad format
    private var bannerRetryAttempt = 0
    private var interstitialRetryAttempt = 0
    private var rewardedRetryAttempt = 0

    private var bannerRetryRunnable: Runnable? = null
    private var interstitialRetryRunnable: Runnable? = null
    private var rewardedRetryRunnable: Runnable? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        applyEdgeToEdgeInsets()
        binding.tvBuildBadge.text = if (BuildConfig.DEBUG) "DEBUG" else "RELEASE"

        setupButtons()
        updateUiState()

        logEvent("APP", "Started (LevelPlay Tester, debug=${BuildConfig.DEBUG})")
        fetchRemoteConfig(isReload = false)
    }

    private fun applyEdgeToEdgeInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(binding.rootLayout) { view, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(systemBars.left, systemBars.top, systemBars.right, systemBars.bottom)
            insets
        }
    }

    private fun setupButtons() {
        binding.btnLoadBanner.setOnClickListener {
            bannerRetryAttempt = 0
            cancelBannerRetry()
            loadAndShowBanner()
        }

        binding.btnHideBanner.setOnClickListener {
            cancelBannerRetry()
            hideAndDestroyBanner()
        }

        binding.btnLoadInterstitial.setOnClickListener {
            interstitialRetryAttempt = 0
            cancelInterstitialRetry()
            loadInterstitial()
        }

        binding.btnShowInterstitial.setOnClickListener {
            showInterstitial()
        }

        binding.btnLoadRewarded.setOnClickListener {
            rewardedRetryAttempt = 0
            cancelRewardedRetry()
            loadRewarded()
        }

        binding.btnShowRewarded.setOnClickListener {
            showRewarded()
        }

        binding.btnReloadConfig.setOnClickListener {
            logEvent("CONFIG", "Manual reload requested")
            fetchRemoteConfig(isReload = true)
        }

        binding.btnOpenTestSuite.setOnClickListener {
            openTestSuite()
        }

        binding.btnClearLog.setOnClickListener {
            binding.tvLog.text = ""
        }

        binding.btnCopyLog.setOnClickListener {
            val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("LevelPlay Log", binding.tvLog.text))
            logEvent("UI", "Log copied to clipboard")
        }
    }

    // -------------------------------------------------------------------------
    // Remote Config (Google Drive JSON + Cache Fallback + Validation)
    // -------------------------------------------------------------------------

    private fun fetchRemoteConfig(isReload: Boolean) {
        if (DRIVE_FILE_ID.isBlank() || DRIVE_FILE_ID == "REPLACE_WITH_YOUR_DRIVE_FILE_ID") {
            configSourceLabel = "missing FILE_ID"
            logEvent("CONFIG", "DRIVE_FILE_ID placeholder not replaced. Checking cache...")
            handleConfigDownloadFailure("DRIVE_FILE_ID is not configured", isReload)
            return
        }

        configSourceLabel = "downloading..."
        binding.btnReloadConfig.isEnabled = false
        updateUiState()

        val url = buildDriveUrl(DRIVE_FILE_ID.trim())
        networkExecutor.execute {
            val downloadResult = downloadTextWithRedirects(url)
            mainHandler.post {
                if (isFinishing || isDestroyed) return@post
                binding.btnReloadConfig.isEnabled = true

                downloadResult.onSuccess { rawBody ->
                    when (val parsed = parseAndValidateConfig(rawBody)) {
                        is ConfigParseResult.Valid -> {
                            parsed.warnings.forEach { warn ->
                                logEvent("CONFIG", "WARNING: $warn")
                            }
                            saveCachedConfig(rawBody)
                            configSourceLabel = if (isReload) "remote (reloaded)" else "remote"
                            logEvent("CONFIG", "Loaded valid config from Google Drive")
                            applyConfig(parsed.config, isReload)
                        }

                        is ConfigParseResult.Invalid -> {
                            logEvent("CONFIG", "Remote config rejected: ${parsed.reason}")
                            handleConfigDownloadFailure(parsed.reason, isReload)
                        }
                    }
                }.onFailure { err ->
                    val reason = err.message ?: err.javaClass.simpleName
                    logEvent("CONFIG", "Download failed: $reason")
                    handleConfigDownloadFailure(reason, isReload)
                }
            }
        }
    }

    private fun downloadTextWithRedirects(initialUrl: String): Result<String> {
        var currentUrl = initialUrl
        var redirects = 0

        while (redirects <= MAX_REDIRECTS) {
            var connection: HttpURLConnection? = null
            try {
                connection = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                    instanceFollowRedirects = false
                    connectTimeout = CONNECT_TIMEOUT_MS
                    readTimeout = READ_TIMEOUT_MS
                    requestMethod = "GET"
                    setRequestProperty("Accept", "application/json, text/plain, */*")
                    setRequestProperty("User-Agent", "LevelPlayMediationTester/1.0")
                }

                val status = connection.responseCode
                if (status in 300..399) {
                    val location = connection.getHeaderField("Location")
                        ?: return Result.failure(IllegalStateException("HTTP $status redirect with no Location header"))
                    currentUrl = URL(URL(currentUrl), location).toString()
                    redirects++
                    continue
                }

                if (status !in 200..299) {
                    return Result.failure(IllegalStateException("HTTP $status from Google Drive"))
                }

                val contentType = connection.contentType?.lowercase(Locale.US).orEmpty()
                val body = connection.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                val trimmed = body.trim()

                if (trimmed.isEmpty()) {
                    return Result.failure(IllegalStateException("Empty response body"))
                }

                if (contentType.contains("text/html") ||
                    trimmed.startsWith("<!", ignoreCase = true) ||
                    trimmed.startsWith("<html", ignoreCase = true) ||
                    trimmed.startsWith("<")
                ) {
                    return Result.failure(
                        IllegalStateException(
                            "Received HTML page instead of JSON (check Drive sharing = 'Anyone with the link' or file size warning)"
                        )
                    )
                }

                return Result.success(trimmed)
            } catch (e: Exception) {
                return Result.failure(e)
            } finally {
                connection?.disconnect()
            }
        }

        return Result.failure(IllegalStateException("Too many redirects (>$MAX_REDIRECTS)"))
    }

    private fun parseAndValidateConfig(rawJson: String): ConfigParseResult {
        val trimmed = rawJson.trim()
        if (trimmed.startsWith("<")) {
            return ConfigParseResult.Invalid("HTML response detected instead of JSON")
        }

        val json = try {
            JSONObject(trimmed)
        } catch (e: Exception) {
            return ConfigParseResult.Invalid("Invalid JSON: ${e.message}")
        }

        val warnings = mutableListOf<String>()

        val providerAds = json.optString("PROVIDER_ADS", "").trim()
        if (providerAds.isEmpty()) {
            warnings.add("PROVIDER_ADS is empty (expected IRONSOURCE)")
        } else if (!providerAds.equals("IRONSOURCE", ignoreCase = true)) {
            warnings.add("PROVIDER_ADS='$providerAds' (expected IRONSOURCE)")
        }

        val appKey = json.optString("IRONSOURCE_ID", "").trim()
        if (appKey.isEmpty() || appKey.equals("app_key", ignoreCase = true)) {
            return ConfigParseResult.Invalid("IRONSOURCE_ID (LevelPlay app key) is empty or still placeholder")
        }

        val bannerEnabled = parseYesNo(json.optString("BANNER_ENABLED", "NO"))
        val interstitialEnabled = parseYesNo(json.optString("INTERSTITIAL_ENABLED", "NO"))
        val rewardedEnabled = parseYesNo(json.optString("ADS_VIDEO", "NO"))

        val bannerId = json.optString("BANNER_IRONSOURCE", "").trim()
        val interstitialId = json.optString("INTERSTITIAL_IRONSOURCE", "").trim()
        val rewardedId = json.optString("REWARDED_IRONSOURCE", "").trim()

        if (bannerEnabled && isEmptyOrPlaceholder(bannerId)) {
            warnings.add("BANNER_ENABLED=YES but BANNER_IRONSOURCE is empty/placeholder")
        }
        if (interstitialEnabled && isEmptyOrPlaceholder(interstitialId)) {
            warnings.add("INTERSTITIAL_ENABLED=YES but INTERSTITIAL_IRONSOURCE is empty/placeholder")
        }
        if (rewardedEnabled && isEmptyOrPlaceholder(rewardedId)) {
            warnings.add("ADS_VIDEO=YES but REWARDED_IRONSOURCE is empty/placeholder")
        }

        val positionRaw = json.optString("BANNER_POSITION", "BOTTOM").trim().uppercase(Locale.US)
        val bannerPosition = when (positionRaw) {
            "TOP" -> RemoteConfig.BannerPosition.TOP
            "BOTTOM", "" -> RemoteConfig.BannerPosition.BOTTOM
            else -> {
                warnings.add("Unknown BANNER_POSITION='$positionRaw', defaulting to BOTTOM")
                RemoteConfig.BannerPosition.BOTTOM
            }
        }

        val config = RemoteConfig(
            providerAds = providerAds,
            appKey = appKey,
            bannerAdUnitId = bannerId,
            interstitialAdUnitId = interstitialId,
            rewardedAdUnitId = rewardedId,
            bannerEnabled = bannerEnabled,
            interstitialEnabled = interstitialEnabled,
            rewardedEnabled = rewardedEnabled,
            bannerPosition = bannerPosition,
            bannerPlacement = json.optString("BANNER_PLACEMENT", "").trim(),
            interstitialPlacement = json.optString("INTERSTITIAL_PLACEMENT", "").trim(),
            rewardedPlacement = json.optString("REWARDED_PLACEMENT", "").trim()
        )
        return ConfigParseResult.Valid(config, warnings)
    }

    private fun parseYesNo(value: String): Boolean {
        val v = value.trim().uppercase(Locale.US)
        return v == "YES" || v == "TRUE" || v == "1"
    }

    private fun isEmptyOrPlaceholder(id: String): Boolean =
        id.isEmpty() || id.equals("ad_unit_id", ignoreCase = true)

    private fun handleConfigDownloadFailure(reason: String, isReload: Boolean) {
        if (isReload && activeConfig != null) {
            configSourceLabel = "kept current (reload failed)"
            logEvent("CONFIG", "Reload failed ($reason); keeping current active config")
            updateUiState()
            return
        }

        val cachedRaw = loadCachedConfig()
        if (cachedRaw != null) {
            when (val parsed = parseAndValidateConfig(cachedRaw)) {
                is ConfigParseResult.Valid -> {
                    configSourceLabel = "cache fallback"
                    logEvent("CONFIG", "Using cached valid config because download failed ($reason)")
                    applyConfig(parsed.config, isReload = false)
                    return
                }

                is ConfigParseResult.Invalid -> {
                    logEvent("CONFIG", "Cached config is also invalid: ${parsed.reason}")
                }
            }
        }

        configSourceLabel = "ERROR: $reason"
        sdkStateLabel = "NOT initialized (no valid config)"
        logEvent("CONFIG", "No valid remote or cached config. SDK will NOT initialize.")
        updateUiState()
    }

    private fun saveCachedConfig(rawJson: String) {
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_CACHED_CONFIG_JSON, rawJson)
            .apply()
    }

    private fun loadCachedConfig(): String? =
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_CACHED_CONFIG_JSON, null)

    private fun applyConfig(newConfig: RemoteConfig, isReload: Boolean) {
        val previous = activeConfig
        val baseIds = initializedConfigIds

        if (isReload && baseIds != null && newConfig.idsDifferFrom(baseIds)) {
            restartRequired = true
            logEvent("CONFIG", "App key or ad unit ID changed — restart app to apply")
        } else if (isReload && baseIds != null && !newConfig.idsDifferFrom(baseIds)) {
            restartRequired = false
        }

        activeConfig = newConfig
        logEvent(
            "CONFIG",
            "Applied: banner=${yesNo(newConfig.bannerEnabled)} (${newConfig.bannerPosition}), " +
                "interstitial=${yesNo(newConfig.interstitialEnabled)}, " +
                "rewarded(ADS_VIDEO)=${yesNo(newConfig.rewardedEnabled)}, " +
                "placements=[B:'${newConfig.bannerPlacement}', I:'${newConfig.interstitialPlacement}', R:'${newConfig.rewardedPlacement}']"
        )

        // Apply on/off flags immediately
        if (!newConfig.bannerEnabled && isBannerShown) {
            cancelBannerRetry()
            hideAndDestroyBanner()
            logEvent("BANNER", "Hidden because BANNER_ENABLED=NO")
        }
        if (!newConfig.interstitialEnabled) {
            cancelInterstitialRetry()
            isInterstitialReady = false
        }
        if (!newConfig.rewardedEnabled) {
            cancelRewardedRetry()
            isRewardedReady = false
        }

        // Apply banner position change immediately if banner is currently mounted
        if (isReload && previous != null && previous.bannerPosition != newConfig.bannerPosition && bannerAdView != null) {
            moveBannerToPosition(newConfig.bannerPosition)
            logEvent("BANNER", "Moved live banner to ${newConfig.bannerPosition}")
        }

        // Apply banner placement change immediately on next load or recreate if needed
        if (isReload && previous != null && previous.bannerPlacement != newConfig.bannerPlacement && isBannerShown) {
            logEvent("BANNER", "Banner placement updated to '${newConfig.bannerPlacement}' (re-tap Load/Show Banner to apply to ad view)")
        }

        updateUiState()

        // Initialize SDK only once, and only after valid config is loaded
        if (!isSdkInitialized && !isSdkInitializing) {
            initializeLevelPlay(newConfig)
        }
    }

    // -------------------------------------------------------------------------
    // LevelPlay 9.x SDK Initialization & Test Suite (Debug Only)
    // -------------------------------------------------------------------------

    private fun initializeLevelPlay(config: RemoteConfig) {
        isSdkInitializing = true
        initializedConfigIds = config
        sdkStateLabel = "initializing..."
        updateUiState()

        // Enable the LevelPlay Integration Test Suite ONLY in debug builds, BEFORE init()
        if (BuildConfig.DEBUG) {
            LevelPlay.setMetaData("is_test_suite", "enable")
            logEvent("SDK", "Test Suite metadata enabled (debug build only)")
        }

        val initRequest = LevelPlayInitRequest.Builder(config.appKey).build()
        logEvent("SDK", "Initializing LevelPlay with appKey=${maskId(config.appKey)}")

        LevelPlay.init(this, initRequest, object : LevelPlayInitListener {
            override fun onInitSuccess(configuration: LevelPlayConfiguration) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isSdkInitializing = false
                    isSdkInitialized = true
                    sdkStateLabel = "initialized"
                    logEvent("SDK", "onInitSuccess ($configuration)")
                    if (BuildConfig.DEBUG) {
                        logEvent("SDK", "Tip: Tap 'Open Test Suite' before loading any ads for a clean test session")
                    }
                    updateUiState()
                }
            }

            override fun onInitFailed(error: LevelPlayInitError) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isSdkInitializing = false
                    isSdkInitialized = false
                    sdkStateLabel = "init failed (${error.errorCode})"
                    logEvent("SDK", "onInitFailed code=${error.errorCode} msg=${error.errorMessage}")
                    updateUiState()
                }
            }
        })
    }

    private fun openTestSuite() {
        if (!BuildConfig.DEBUG) {
            logEvent("TEST_SUITE", "Disabled in release builds")
            return
        }
        if (!isSdkInitialized) {
            logEvent("TEST_SUITE", "Cannot open before SDK initialization completes")
            return
        }
        if (hasLoadedAnyAdThisSession) {
            logEvent(
                "TEST_SUITE",
                "Note: Ads were already loaded in this session. For cleanest results, restart and open Test Suite immediately after init."
            )
        }
        logEvent("TEST_SUITE", "Launching LevelPlay Test Suite")
        LevelPlay.launchTestSuite(applicationContext)
    }

    // -------------------------------------------------------------------------
    // Banner Ad Unit API (LevelPlayBannerAdView)
    // -------------------------------------------------------------------------

    private fun loadAndShowBanner() {
        val config = activeConfig
        val baseIds = initializedConfigIds
        if (!isSdkInitialized || config == null || baseIds == null) {
            logEvent("BANNER", "SDK not initialized yet")
            return
        }
        if (!config.bannerEnabled) {
            logEvent("BANNER", "Disabled by config (BANNER_ENABLED=NO)")
            return
        }
        val adUnitId = baseIds.bannerAdUnitId
        if (isEmptyOrPlaceholder(adUnitId)) {
            logEvent("BANNER", "Cannot load: BANNER_IRONSOURCE is empty or placeholder")
            return
        }

        // Destroy any existing instance so updated placement/position takes effect cleanly
        hideAndDestroyBanner()

        val configBuilder = LevelPlayBannerAdView.Config.Builder()
            .setAdSize(LevelPlayAdSize.BANNER)
        if (config.bannerPlacement.isNotEmpty()) {
            configBuilder.setPlacementName(config.bannerPlacement)
        }

        val banner = LevelPlayBannerAdView(this, adUnitId, configBuilder.build())
        banner.setBannerListener(object : LevelPlayBannerAdViewListener {
            override fun onAdLoaded(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    bannerRetryAttempt = 0
                    cancelBannerRetry()
                    logEvent("BANNER", "onAdLoaded ${formatAdInfo(adInfo)}")
                }
            }

            override fun onAdLoadFailed(error: LevelPlayAdError) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("BANNER", "onAdLoadFailed code=${error.errorCode} msg=${error.errorMessage}")
                    scheduleBannerRetry()
                }
            }

            override fun onAdDisplayed(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("BANNER", "onAdDisplayed ${formatAdInfo(adInfo)}")
                }
            }

            override fun onAdDisplayFailed(adInfo: LevelPlayAdInfo, error: LevelPlayAdError) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("BANNER", "onAdDisplayFailed code=${error.errorCode} msg=${error.errorMessage} ${formatAdInfo(adInfo)}")
                }
            }

            override fun onAdClicked(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("BANNER", "onAdClicked ${formatAdInfo(adInfo)}")
                }
            }

            override fun onAdExpanded(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("BANNER", "onAdExpanded ${formatAdInfo(adInfo)}")
                }
            }

            override fun onAdCollapsed(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("BANNER", "onAdCollapsed ${formatAdInfo(adInfo)}")
                }
            }

            override fun onAdLeftApplication(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("BANNER", "onAdLeftApplication ${formatAdInfo(adInfo)}")
                }
            }
        })

        // Per-instance impression data listener (replaces deprecated global LevelPlay.addImpressionDataListener)
        banner.setImpressionDataListener(object : LevelPlayImpressionDataListener {
            override fun onImpressionSuccess(impressionData: LevelPlayImpressionData) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logImpression("BANNER", impressionData)
                }
            }
        })

        bannerAdView = banner
        isBannerShown = true
        hasLoadedAnyAdThisSession = true

        attachBannerToPosition(banner, config.bannerPosition)
        logEvent("BANNER", "loadAd() unit=${maskId(adUnitId)} pos=${config.bannerPosition} placement='${config.bannerPlacement}'")
        banner.loadAd()
        updateUiState()
    }

    private fun attachBannerToPosition(banner: LevelPlayBannerAdView, position: RemoteConfig.BannerPosition) {
        binding.bannerContainerTop.removeAllViews()
        binding.bannerContainerBottom.removeAllViews()
        binding.bannerContainerTop.visibility = View.GONE
        binding.bannerContainerBottom.visibility = View.GONE

        val target = if (position == RemoteConfig.BannerPosition.TOP) {
            binding.bannerContainerTop
        } else {
            binding.bannerContainerBottom
        }
        val params = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER_HORIZONTAL
        )
        target.addView(banner, params)
        target.visibility = View.VISIBLE
    }

    private fun moveBannerToPosition(position: RemoteConfig.BannerPosition) {
        val banner = bannerAdView ?: return
        attachBannerToPosition(banner, position)
    }

    private fun hideAndDestroyBanner() {
        bannerAdView?.let { banner ->
            banner.pauseAutoRefresh()
            banner.destroy()
            logEvent("BANNER", "Destroyed and hidden")
        }
        bannerAdView = null
        isBannerShown = false
        binding.bannerContainerTop.removeAllViews()
        binding.bannerContainerBottom.removeAllViews()
        binding.bannerContainerTop.visibility = View.GONE
        binding.bannerContainerBottom.visibility = View.GONE
        updateUiState()
    }

    private fun scheduleBannerRetry() {
        if (activeConfig?.bannerEnabled != true || !isBannerShown) return
        if (bannerRetryAttempt >= MAX_RETRY_ATTEMPTS) {
            logEvent("BANNER", "Max retry attempts ($MAX_RETRY_ATTEMPTS) reached; tap Load/Show Banner to try again")
            return
        }
        val delayMs = computeBackoffMs(bannerRetryAttempt++)
        logEvent("BANNER", "Retrying load in ${delayMs / 1000}s (attempt $bannerRetryAttempt/$MAX_RETRY_ATTEMPTS)")
        cancelBannerRetry()
        val runnable = Runnable {
            if (!isFinishing && !isDestroyed && isBannerShown && activeConfig?.bannerEnabled == true) {
                logEvent("BANNER", "Executing scheduled retry #$bannerRetryAttempt")
                bannerAdView?.loadAd()
            }
        }
        bannerRetryRunnable = runnable
        mainHandler.postDelayed(runnable, delayMs)
    }

    private fun cancelBannerRetry() {
        bannerRetryRunnable?.let { mainHandler.removeCallbacks(it) }
        bannerRetryRunnable = null
    }

    // -------------------------------------------------------------------------
    // Interstitial Ad Unit API (LevelPlayInterstitialAd)
    // -------------------------------------------------------------------------

    private fun ensureInterstitialAd(): LevelPlayInterstitialAd? {
        val existing = interstitialAd
        if (existing != null) return existing

        val adUnitId = initializedConfigIds?.interstitialAdUnitId.orEmpty()
        if (isEmptyOrPlaceholder(adUnitId)) {
            logEvent("INTERSTITIAL", "Cannot load: INTERSTITIAL_IRONSOURCE is empty or placeholder")
            return null
        }

        val ad = LevelPlayInterstitialAd(adUnitId)
        ad.setListener(object : LevelPlayInterstitialAdListener {
            override fun onAdLoaded(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    interstitialRetryAttempt = 0
                    cancelInterstitialRetry()
                    isInterstitialReady = true
                    logEvent("INTERSTITIAL", "onAdLoaded ${formatAdInfo(adInfo)}")
                    updateUiState()
                }
            }

            override fun onAdLoadFailed(error: LevelPlayAdError) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isInterstitialReady = false
                    logEvent("INTERSTITIAL", "onAdLoadFailed code=${error.errorCode} msg=${error.errorMessage}")
                    updateUiState()
                    scheduleInterstitialRetry()
                }
            }

            override fun onAdDisplayed(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isInterstitialReady = false
                    logEvent("INTERSTITIAL", "onAdDisplayed ${formatAdInfo(adInfo)}")
                    updateUiState()
                }
            }

            override fun onAdDisplayFailed(error: LevelPlayAdError, adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isInterstitialReady = false
                    logEvent("INTERSTITIAL", "onAdDisplayFailed code=${error.errorCode} msg=${error.errorMessage} ${formatAdInfo(adInfo)}")
                    updateUiState()
                }
            }

            override fun onAdClicked(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("INTERSTITIAL", "onAdClicked ${formatAdInfo(adInfo)}")
                }
            }

            override fun onAdClosed(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isInterstitialReady = false
                    logEvent("INTERSTITIAL", "onAdClosed ${formatAdInfo(adInfo)}")
                    updateUiState()
                }
            }
        })

        ad.setImpressionDataListener(object : LevelPlayImpressionDataListener {
            override fun onImpressionSuccess(impressionData: LevelPlayImpressionData) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logImpression("INTERSTITIAL", impressionData)
                }
            }
        })

        interstitialAd = ad
        return ad
    }

    private fun loadInterstitial() {
        val config = activeConfig
        if (!isSdkInitialized || config == null) {
            logEvent("INTERSTITIAL", "SDK not initialized yet")
            return
        }
        if (!config.interstitialEnabled) {
            logEvent("INTERSTITIAL", "Disabled by config (INTERSTITIAL_ENABLED=NO)")
            return
        }
        val ad = ensureInterstitialAd() ?: return
        hasLoadedAnyAdThisSession = true
        isInterstitialReady = false
        updateUiState()
        logEvent("INTERSTITIAL", "loadAd() unit=${maskId(initializedConfigIds?.interstitialAdUnitId.orEmpty())}")
        ad.loadAd()
    }

    private fun showInterstitial() {
        val config = activeConfig ?: return
        if (!config.interstitialEnabled) {
            logEvent("INTERSTITIAL", "Disabled by config (INTERSTITIAL_ENABLED=NO)")
            updateUiState()
            return
        }
        val ad = interstitialAd
        if (ad == null || !ad.isAdReady()) {
            isInterstitialReady = false
            logEvent("INTERSTITIAL", "Ad is not ready")
            updateUiState()
            return
        }
        if (config.interstitialPlacement.isNotEmpty()) {
            logEvent("INTERSTITIAL", "showAd(placement='${config.interstitialPlacement}')")
            ad.showAd(this, config.interstitialPlacement)
        } else {
            logEvent("INTERSTITIAL", "showAd()")
            ad.showAd(this)
        }
    }

    private fun scheduleInterstitialRetry() {
        if (activeConfig?.interstitialEnabled != true) return
        if (interstitialRetryAttempt >= MAX_RETRY_ATTEMPTS) {
            logEvent("INTERSTITIAL", "Max retry attempts ($MAX_RETRY_ATTEMPTS) reached; tap Load Interstitial to try again")
            return
        }
        val delayMs = computeBackoffMs(interstitialRetryAttempt++)
        logEvent("INTERSTITIAL", "Retrying load in ${delayMs / 1000}s (attempt $interstitialRetryAttempt/$MAX_RETRY_ATTEMPTS)")
        cancelInterstitialRetry()
        val runnable = Runnable {
            if (!isFinishing && !isDestroyed && activeConfig?.interstitialEnabled == true && !isInterstitialReady) {
                logEvent("INTERSTITIAL", "Executing scheduled retry #$interstitialRetryAttempt")
                interstitialAd?.loadAd()
            }
        }
        interstitialRetryRunnable = runnable
        mainHandler.postDelayed(runnable, delayMs)
    }

    private fun cancelInterstitialRetry() {
        interstitialRetryRunnable?.let { mainHandler.removeCallbacks(it) }
        interstitialRetryRunnable = null
    }

    // -------------------------------------------------------------------------
    // Rewarded Ad Unit API (LevelPlayRewardedAd)
    // -------------------------------------------------------------------------

    private fun ensureRewardedAd(): LevelPlayRewardedAd? {
        val existing = rewardedAd
        if (existing != null) return existing

        val adUnitId = initializedConfigIds?.rewardedAdUnitId.orEmpty()
        if (isEmptyOrPlaceholder(adUnitId)) {
            logEvent("REWARDED", "Cannot load: REWARDED_IRONSOURCE is empty or placeholder")
            return null
        }

        val ad = LevelPlayRewardedAd(adUnitId)
        ad.setListener(object : LevelPlayRewardedAdListener {
            override fun onAdLoaded(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    rewardedRetryAttempt = 0
                    cancelRewardedRetry()
                    isRewardedReady = true
                    logEvent("REWARDED", "onAdLoaded ${formatAdInfo(adInfo)}")
                    updateUiState()
                }
            }

            override fun onAdLoadFailed(error: LevelPlayAdError) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isRewardedReady = false
                    logEvent("REWARDED", "onAdLoadFailed code=${error.errorCode} msg=${error.errorMessage}")
                    updateUiState()
                    scheduleRewardedRetry()
                }
            }

            override fun onAdDisplayed(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isRewardedReady = false
                    logEvent("REWARDED", "onAdDisplayed ${formatAdInfo(adInfo)}")
                    updateUiState()
                }
            }

            override fun onAdDisplayFailed(error: LevelPlayAdError, adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isRewardedReady = false
                    logEvent("REWARDED", "onAdDisplayFailed code=${error.errorCode} msg=${error.errorMessage} ${formatAdInfo(adInfo)}")
                    updateUiState()
                }
            }

            override fun onAdClicked(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("REWARDED", "onAdClicked ${formatAdInfo(adInfo)}")
                }
            }

            override fun onAdClosed(adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    isRewardedReady = false
                    logEvent("REWARDED", "onAdClosed ${formatAdInfo(adInfo)}")
                    updateUiState()
                }
            }

            override fun onAdRewarded(reward: LevelPlayReward, adInfo: LevelPlayAdInfo) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logEvent("REWARDED", "onAdRewarded name='${reward.name}' amount=${reward.amount} ${formatAdInfo(adInfo)}")
                }
            }
        })

        ad.setImpressionDataListener(object : LevelPlayImpressionDataListener {
            override fun onImpressionSuccess(impressionData: LevelPlayImpressionData) {
                mainHandler.post {
                    if (isFinishing || isDestroyed) return@post
                    logImpression("REWARDED", impressionData)
                }
            }
        })

        rewardedAd = ad
        return ad
    }

    private fun loadRewarded() {
        val config = activeConfig
        if (!isSdkInitialized || config == null) {
            logEvent("REWARDED", "SDK not initialized yet")
            return
        }
        if (!config.rewardedEnabled) {
            logEvent("REWARDED", "Disabled by config (ADS_VIDEO=NO)")
            return
        }
        val ad = ensureRewardedAd() ?: return
        hasLoadedAnyAdThisSession = true
        isRewardedReady = false
        updateUiState()
        logEvent("REWARDED", "loadAd() unit=${maskId(initializedConfigIds?.rewardedAdUnitId.orEmpty())}")
        ad.loadAd()
    }

    private fun showRewarded() {
        val config = activeConfig ?: return
        if (!config.rewardedEnabled) {
            logEvent("REWARDED", "Disabled by config (ADS_VIDEO=NO)")
            updateUiState()
            return
        }
        val ad = rewardedAd
        if (ad == null || !ad.isAdReady()) {
            isRewardedReady = false
            logEvent("REWARDED", "Ad is not ready")
            updateUiState()
            return
        }
        if (config.rewardedPlacement.isNotEmpty()) {
            logEvent("REWARDED", "showAd(placement='${config.rewardedPlacement}')")
            ad.showAd(this, config.rewardedPlacement)
        } else {
            logEvent("REWARDED", "showAd()")
            ad.showAd(this)
        }
    }

    private fun scheduleRewardedRetry() {
        if (activeConfig?.rewardedEnabled != true) return
        if (rewardedRetryAttempt >= MAX_RETRY_ATTEMPTS) {
            logEvent("REWARDED", "Max retry attempts ($MAX_RETRY_ATTEMPTS) reached; tap Load Rewarded to try again")
            return
        }
        val delayMs = computeBackoffMs(rewardedRetryAttempt++)
        logEvent("REWARDED", "Retrying load in ${delayMs / 1000}s (attempt $rewardedRetryAttempt/$MAX_RETRY_ATTEMPTS)")
        cancelRewardedRetry()
        val runnable = Runnable {
            if (!isFinishing && !isDestroyed && activeConfig?.rewardedEnabled == true && !isRewardedReady) {
                logEvent("REWARDED", "Executing scheduled retry #$rewardedRetryAttempt")
                rewardedAd?.loadAd()
            }
        }
        rewardedRetryRunnable = runnable
        mainHandler.postDelayed(runnable, delayMs)
    }

    private fun cancelRewardedRetry() {
        rewardedRetryRunnable?.let { mainHandler.removeCallbacks(it) }
        rewardedRetryRunnable = null
    }

    // -------------------------------------------------------------------------
    // UI State & Formatting Helpers
    // -------------------------------------------------------------------------

    private fun updateUiState() {
        val cfg = activeConfig
        val bannerEnabled = cfg?.bannerEnabled == true
        val interstitialEnabled = cfg?.interstitialEnabled == true
        val rewardedEnabled = cfg?.rewardedEnabled == true

        binding.btnLoadBanner.isEnabled = isSdkInitialized && bannerEnabled
        binding.btnHideBanner.isEnabled = isBannerShown

        binding.btnLoadInterstitial.isEnabled = isSdkInitialized && interstitialEnabled
        binding.btnShowInterstitial.isEnabled = isSdkInitialized && interstitialEnabled && isInterstitialReady

        binding.btnLoadRewarded.isEnabled = isSdkInitialized && rewardedEnabled
        binding.btnShowRewarded.isEnabled = isSdkInitialized && rewardedEnabled && isRewardedReady

        binding.btnOpenTestSuite.isEnabled = BuildConfig.DEBUG && isSdkInitialized

        val flagsSummary = if (cfg != null) {
            "B:${yesNo(cfg.bannerEnabled)}(${cfg.bannerPosition}) I:${yesNo(cfg.interstitialEnabled)} R:${yesNo(cfg.rewardedEnabled)}"
        } else {
            "none"
        }

        val restartLine = if (restartRequired) "\nNotice: restart app to apply" else ""
        binding.tvStatus.text = "Config: $configSourceLabel | $flagsSummary\nSDK: $sdkStateLabel$restartLine"
    }

    private fun logImpression(format: String, data: LevelPlayImpressionData) {
        val network = data.adNetwork ?: "unknown"
        val revenue = data.revenue?.let { String.format(Locale.US, "$%.6f", it) } ?: "n/a"
        val precision = data.precision ?: "n/a"
        val placement = data.placement.orEmpty()
        val instance = data.instanceName.orEmpty()
        logEvent(
            format,
            "IMPRESSION network=$network revenue=$revenue precision=$precision placement='$placement' instance='$instance'"
        )
    }

    private fun formatAdInfo(adInfo: LevelPlayAdInfo): String {
        val network = adInfo.adNetwork
        val rev = adInfo.revenue?.let { String.format(Locale.US, "$%.6f", it) } ?: "n/a"
        return "[net=$network rev=$rev unit=${maskId(adInfo.adUnitId)}]"
    }

    private fun logEvent(tag: String, message: String) {
        val timestamp = timeFormat.format(Date())
        val line = "[$timestamp] [$tag] $message\n"
        binding.tvLog.append(line)
        binding.logScrollView.post {
            binding.logScrollView.fullScroll(View.FOCUS_DOWN)
        }
    }

    private fun computeBackoffMs(attemptIndex: Int): Long =
        min(MAX_RETRY_DELAY_MS, INITIAL_RETRY_DELAY_MS shl attemptIndex)

    private fun yesNo(flag: Boolean): String = if (flag) "YES" else "NO"

    private fun maskId(id: String): String =
        if (id.length <= 6) id else "${id.take(3)}...${id.takeLast(3)}"

    override fun onDestroy() {
        cancelBannerRetry()
        cancelInterstitialRetry()
        cancelRewardedRetry()
        bannerAdView?.destroy()
        bannerAdView = null
        networkExecutor.shutdownNow()
        super.onDestroy()
    }
}
