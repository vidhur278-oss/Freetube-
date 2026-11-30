"""Apply targeted native fixes to the immutable uploaded source archive."""
from pathlib import Path
import sys

root = Path(sys.argv[1])
k = root / "app/src/main/java/com/example"

def replace(path, old, new, count=1):
    p = k / path
    s = p.read_text()
    assert s.count(old) == count, f"{path}: expected {count} occurrence(s), got {s.count(old)}"
    p.write_text(s.replace(old, new))

repo = "data/remote/YouTubeRepository.kt"
vm = "viewmodel/FreeTubeViewModel.kt"
state = "viewmodel/FreeTubeUiState.kt"
main = "MainActivity.kt"
sheet = "ui/components/FeedModals.kt"

# Channel lookup uses the same direct YouTube family as search and home.
# Read the selected tab's endpoint rather than guessing its encoded parameters.
replace(repo, '        for (mirror in listOfNotNull(cleanHttpsBase(pipedInstance)) + pipedMirrors) {\n            getJson("$mirror/channel/$channelId")',
'''        fetchChannelFromInnerTube(channelId, tab, sort)?.let {
            return@withContext Result.success(it)
        }

        for (mirror in listOfNotNull(cleanHttpsBase(pipedInstance)) + pipedMirrors) {
            getJson("$mirror/channel/$channelId")''')
replace(repo, '    private fun filterAndSortChannelVideos(',
'''    private fun fetchChannelFromInnerTube(channelId: String, tab: String, sort: String): ChannelFeedResult? {
        if (!channelId.matches(Regex("UC[A-Za-z0-9_-]{22}"))) return null
        fun browse(params: String? = null): JSONObject? {
            val payload = JSONObject().apply {
                put("context", webClientContext())
                put("browseId", channelId)
                if (!params.isNullOrBlank()) put("params", params)
            }
            return postJson("https://www.youtube.com/youtubei/v1/browse?prettyPrint=false", payload)
        }
        val initial = browse() ?: return null
        val metadata = initial.optJSONObject("metadata")?.optJSONObject("channelMetadataRenderer")
        val channelName = metadata?.optString("title").orEmpty()
        if (channelName.isBlank()) return null
        val avatar = metadata?.optJSONObject("avatar")?.optJSONArray("thumbnails")
            ?.optJSONObject(0)?.optString("url").orEmpty()
        val channel = ChannelDetails(
            id = channelId,
            name = channelName,
            avatar = if (avatar.startsWith("//")) "https:$avatar" else avatar,
            description = metadata?.optString("description").orEmpty()
        )
        fun findTab(node: Any?, target: String): JSONObject? {
            when (node) {
                is JSONObject -> {
                    val renderer = node.optJSONObject("tabRenderer")
                    if (renderer != null && renderer.optString("title").equals(target, true)) return renderer
                    val keys = node.keys()
                    while (keys.hasNext()) {
                        findTab(node.opt(keys.next()), target)?.let { return it }
                    }
                }
                is JSONArray -> for (i in 0 until node.length()) {
                    findTab(node.opt(i), target)?.let { return it }
                }
            }
            return null
        }
        val selected = findTab(initial, when (tab) {
            "shorts" -> "Shorts"
            "live" -> "Live"
            else -> "Videos"
        }) ?: return null
        val endpoint = selected.optJSONObject("endpoint")?.optJSONObject("browseEndpoint")
        val params = endpoint?.optString("params").orEmpty()
        val content = if (selected.optBoolean("selected")) selected.opt("content")
            else if (params.isNotBlank()) {
                val page = browse(params) ?: return null
                findTab(page, selected.optString("title"))?.opt("content") ?: return null
            } else return null
        val videos = mutableListOf<Video>()
        extractInnerTubeRenderers(content, videos, mutableListOf<ChannelDetails>())
        // Some channel tabs omit the owner because it is implicit in the page.
        val owned = videos.filter { it.channelId.isBlank() || it.channelId == channelId }
            .distinctBy { it.id }
            .map { it.copy(
                channelId = channelId,
                channelTitle = channelName,
                channelAvatar = channel.avatar.ifBlank { it.channelAvatar },
                isShort = tab == "shorts" || it.isShort
            ) }
        if (owned.isEmpty()) return null
        return ChannelFeedResult(channel, filterAndSortChannelVideos(owned, tab, sort))
    }

    private fun filterAndSortChannelVideos(''')
# Stop showing normal videos as shorts/live when the selected category is empty.
replace(repo, '        }.ifEmpty { videos }\n\n        return when (sort)', '        }\n\n        return when (sort)')
# Prefer direct working search for Explore before slow mirrors (preserve optional backend).
start = '''        val invList = fetchTrendingInvidious(invType, listOfNotNull(cleanHttpsBase(invidiousInstance)) + invidiousMirrors)
        if (invList.isNotEmpty()) return@withContext Result.success(invList)

        val pipedList = fetchTrendingPiped(invType, listOfNotNull(cleanHttpsBase(pipedInstance)) + pipedMirrors)
        if (pipedList.isNotEmpty()) return@withContext Result.success(pipedList)

'''
replace(repo, start, '')
replace(repo, '        if (fallback.videos.isNotEmpty()) return@withContext Result.success(fallback.videos)\n\n        Result.failure', '        if (fallback.videos.isNotEmpty()) return@withContext Result.success(fallback.videos)\n\n' + start + '        Result.failure')
# Fetch downloadable progressive streams for the chosen video, not whichever video happens to be playing.
replace(repo, '    suspend fun fetchComments(',
'''    suspend fun fetchDownloadFormats(
        videoId: String,
        backendUrl: String,
        pipedInstance: String,
        invidiousInstance: String
    ): Result<List<StreamCandidate>> = withContext(Dispatchers.IO) {
        fun usable(detail: VideoDetailResult?): List<StreamCandidate> =
            (detail?.directStreams.orEmpty() + detail?.audioStreams.orEmpty()).filter {
                it.url.startsWith("https://") && !it.isHls && !it.isDash &&
                    it.mimeType.substringBefore(";").lowercase() in setOf("video/mp4", "audio/mp4", "audio/webm")
            }.distinctBy { Triple(it.height, it.quality, it.mimeType.substringBefore(";")) }
        val inner = usable(fetchVideoFromInnerTube(videoId))
        if (inner.any { !it.isAudioOnly }) return@withContext Result.success(inner)
        val other = usable(fetchVideoDetails(videoId, backendUrl, pipedInstance, invidiousInstance).getOrNull())
        val combined = (inner + other).distinctBy { Triple(it.height, it.quality, it.mimeType.substringBefore(";")) }
        if (combined.isNotEmpty()) Result.success(combined)
        else Result.failure(IllegalStateException("No downloadable direct media format is available for this video."))
    }

    suspend fun fetchComments(''')
# Identify adaptive/manifest streams in optional backend response rather than mislabelling them.
replace(repo, '                            isAudioOnly = o.optBoolean("isAudioOnly", false)',
'''                            isAudioOnly = o.optBoolean("isAudioOnly", false),
                            isHls = o.optBoolean("isHls", false) || url.contains(".m3u8", true),
                            isDash = o.optBoolean("isDash", false) || o.optBoolean("videoOnly", false) || url.contains(".mpd", true)''')
replace(state, '    val isSubFeedLoading: Boolean = false,', '    val isSubFeedLoading: Boolean = false,\n    val subFeedError: String? = null,')
replace(state, '    val downloadModalVideo: Video? = null,', '''    val downloadModalVideo: Video? = null,
    val downloadFormats: List<StreamCandidate> = emptyList(),
    val downloadLoading: Boolean = false,
    val downloadError: String? = null,''')
replace(vm, 'import kotlinx.coroutines.Job', 'import kotlinx.coroutines.Job\nimport kotlinx.coroutines.async\nimport kotlinx.coroutines.awaitAll\nimport kotlinx.coroutines.coroutineScope')
replace(vm, '    private var suggestJob: Job? = null', '''    private var suggestJob: Job? = null
    private var downloadFormatsJob: Job? = null
    private var channelFeedJob: Job? = null
    private var subscriptionFeedJob: Job? = null''')
replace(vm, '''        val st = _uiState.value
        viewModelScope.launch {
            _uiState.update { it.copy(isChannelLoading = true, channelError = null) }''', '''        val st = _uiState.value
        channelFeedJob?.cancel()
        channelFeedJob = viewModelScope.launch {
            _uiState.update { it.copy(isChannelLoading = true, channelError = null) }''')
replace(vm, '''                        activeChannel = res.channel,
                        activeChannelVideos = res.videos,
                        isChannelLoading = false''', '''                        activeChannel = res.channel.copy(
                            name = res.channel.name.ifBlank { it.activeChannel?.name.orEmpty() },
                            avatar = res.channel.avatar.ifBlank { it.activeChannel?.avatar.orEmpty() }
                        ),
                        activeChannelVideos = res.videos,
                        isChannelLoading = false''')
# Preserve local feed while reporting failures; refresh all subscribed channels in small batches.
p = k / vm
s = p.read_text()
a = s.index("    fun refreshSubscriptionFeed() {")
b = s.index("    fun toggleSubscribe(", a)
s = s[:a] + '''    fun refreshSubscriptionFeed() {
        subscriptionFeedJob?.cancel()
        val st = _uiState.value
        val subs = st.subscriptions.distinctBy { it.channelId }
        if (subs.isEmpty()) {
            _uiState.update { it.copy(subscriptionFeedVideos = emptyList(), isSubFeedLoading = false, subFeedError = null) }
            return
        }
        subscriptionFeedJob = viewModelScope.launch {
            _uiState.update { it.copy(isSubFeedLoading = true, subFeedError = null) }
            val collected = mutableListOf<Video>()
            var failed = 0
            for (batch in subs.chunked(4)) {
                val results = coroutineScope {
                    batch.map { sub ->
                        async {
                            ytRepo.fetchChannelDetails(
                                channelId = sub.channelId, tab = "videos", sort = "latest",
                                backendUrl = st.settings.customBackendUrl,
                                pipedInstance = st.settings.pipedInstance,
                                invidiousInstance = st.settings.invidiousInstance
                            )
                        }
                    }.awaitAll()
                }
                results.forEach { result ->
                    result.onSuccess { collected.addAll(it.videos.take(8)) }.onFailure { failed++ }
                }
                // Publish real results progressively, rather than leaving a blank screen.
                if (collected.isNotEmpty()) {
                    _uiState.update { cur ->
                        val videos = collected.distinctBy { it.id }
                        cur.copy(subscriptionFeedVideos = videos,
                            unreadSubVideoIds = videos.map { it.id }.filter { id -> cur.history.none { it.id == id } }.toSet())
                    }
                }
            }
            _uiState.update { it.copy(
                isSubFeedLoading = false,
                subFeedError = if (failed > 0) "$failed of ${subs.size} channels could not be loaded. Pull to retry." else null
            ) }
            recomputeHomeRecommendations()
        }
    }

''' + s[b:]
p.write_text(s)
replace(vm, '        persistCurrentUserData()\n    }\n\n    fun updateSubscriptionChannel', '        persistCurrentUserData()\n        refreshSubscriptionFeed()\n    }\n\n    fun updateSubscriptionChannel')
replace(vm, '        showToast("Imported ${parsed.size} channel(s)")\n        return parsed.size', '        refreshSubscriptionFeed()\n        showToast("Imported ${parsed.size} channel(s)")\n        return parsed.size')
replace("ui/screens/SubscriptionsScreen.kt", '                            title = "No matching subscription videos",\n                            subtitle = "Pull to refresh latest uploads from your subscribed creators.",', '''                            title = if (state.subFeedError != null) "Couldn't load subscription feed" else "No matching subscription videos",
                            subtitle = state.subFeedError ?: "Subscribe to creators or pull to refresh latest uploads.",''')
# Open downloaded format list independently; cancellation and ID checks stop stale responses.
replace(vm, '''    fun setDownloadModalVideo(video: Video?) {
        _uiState.update { it.copy(downloadModalVideo = video) }
    }''', '''    fun setDownloadModalVideo(video: Video?) {
        downloadFormatsJob?.cancel()
        _uiState.update { it.copy(downloadModalVideo = video, downloadFormats = emptyList(),
            downloadLoading = video != null, downloadError = null) }
        if (video == null) return
        val settings = _uiState.value.settings
        downloadFormatsJob = viewModelScope.launch {
            val result = ytRepo.fetchDownloadFormats(video.id, settings.customBackendUrl,
                settings.pipedInstance, settings.invidiousInstance)
            _uiState.update { cur ->
                if (cur.downloadModalVideo?.id != video.id) cur
                else cur.copy(downloadLoading = false,
                    downloadFormats = result.getOrDefault(emptyList()),
                    downloadError = result.exceptionOrNull()?.message)
            }
        }
    }''')
replace(main, '''                directStreams = state.player.directStreams,
                audioStreams = state.player.audioStreams,
                onDismiss''', '''                directStreams = state.downloadFormats.filter { !it.isAudioOnly },
                audioStreams = state.downloadFormats.filter { it.isAudioOnly },
                isLoading = state.downloadLoading,
                error = state.downloadError,
                onRetry = { viewModel.setDownloadModalVideo(dlVideo) },
                onDismiss''')
replace(sheet, '    audioStreams: List<StreamCandidate>,\n    onDismiss: () -> Unit,', '''    audioStreams: List<StreamCandidate>,
    isLoading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    onDismiss: () -> Unit,''')
replace(sheet, '''            if (directStreams.isEmpty() && audioStreams.isEmpty()) {''', '''            if (isLoading) {
                androidx.compose.material3.LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                Text("Finding available download qualities...")
            } else if (directStreams.isEmpty() && audioStreams.isEmpty()) {''')
replace(sheet, '''                            "No unencrypted progressive MP4/M4A stream is exposed for this video right now. Adaptive/PO-token protected streams play inline but cannot be exported via Android DownloadManager.",''', '''                            error ?: "No downloadable direct format is available for this video.",''')
replace(sheet, '''                Text("Video Formats (Downloads folder)", style = MaterialTheme.typography.labelMedium)
                directStreams.take(5).forEach { stream ->''', '''                if (directStreams.isNotEmpty()) Text("Choose quality · Save to Gallery", style = MaterialTheme.typography.labelMedium)
                directStreams.sortedByDescending { it.height }.distinctBy { it.quality }.forEach { stream ->''')
replace(sheet, 'Text("Save MP4", style', 'Text("Save to Gallery", style')
replace(sheet, 'Text("Save M4A", style', 'Text("Save audio", style')
replace(sheet, '''            } else {
                if (directStreams.isNotEmpty()) Text("Choose quality''', '''                TextButton(onClick = onRetry) { Text("Retry") }
            } else {
                if (directStreams.isNotEmpty()) Text("Choose quality''')
# Keep DownloadManager for OS-managed background work and completion notification.
# Modern Android scans non-app-specific public media destinations.
helper = "data/remote/SponsorBlockAndDislikeClient.kt"
replace(helper, '        isAudioOnly: Boolean\n    ): Result<Long>', '        isAudioOnly: Boolean,\n        mimeType: String = if (isAudioOnly) "audio/mp4" else "video/mp4",\n        quality: String = ""\n    ): Result<Long>')
replace(helper, '''            val ext = if (isAudioOnly) "m4a" else "mp4"
            val mime = if (isAudioOnly) "audio/mp4" else "video/mp4"''', '''            val mime = mimeType.substringBefore(";").lowercase()
            val ext = when (mime) {
                "video/mp4" -> "mp4"
                "audio/mp4" -> "m4a"
                "audio/webm" -> "webm"
                else -> return Result.failure(IllegalArgumentException("Unsupported download format."))
            }
            if (android.os.Build.VERSION.SDK_INT < 29) {
                return Result.failure(IllegalStateException("Gallery export requires Android 10 or newer in this build."))
            }
            val suffix = quality.filter { it.isLetterOrDigit() }.take(12).ifBlank { "media" }
            val filename = "${safeName}_${suffix}_${System.currentTimeMillis()}.$ext"
            val folder = if (isAudioOnly) Environment.DIRECTORY_MUSIC else Environment.DIRECTORY_MOVIES''')
replace(helper, '.setTitle("$safeName.$ext")', '.setTitle(filename)')
replace(helper, '.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "$safeName.$ext")', '.setDestinationInExternalPublicDir(folder, "FreeTube/$filename")')
replace(vm, '            isAudioOnly = stream.isAudioOnly\n        )', '            isAudioOnly = stream.isAudioOnly,\n            mimeType = stream.mimeType,\n            quality = stream.quality\n        )')
replace(vm, '            showToast("Download started in Android Downloads")', '            showToast(if (stream.isAudioOnly) "Downloading to Music/FreeTube" else "Downloading to Movies/FreeTube. Gallery will show it after completion.")')
print("Applied targeted native functional fixes.")


# Follow-up: passive press animation must not compete with the button's click handler.
anim = "ui/theme/FreeTubeAnimations.kt"
replace(anim, "import androidx.compose.foundation.gestures.detectTapGestures", "import androidx.compose.ui.input.pointer.PointerEventPass")
replace(anim, '''        .pointerInput(Unit) {
            detectTapGestures(
                onPress = {
                    pressed = true
                    tryAwaitRelease()
                    pressed = false
                }
            )
        }''', '''        .pointerInput(Unit) {
            try {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        pressed = event.changes.any { it.pressed }
                    }
                }
            } finally {
                pressed = false
            }
        }''')

# Give tabs the entire width rather than leaving them the space after five icon buttons.
subscreen = "ui/screens/SubscriptionsScreen.kt"
replace(subscreen, '''                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TabRow(
                        selectedTabIndex = topTab,
                        modifier = Modifier.weight(1f),
                        containerColor = Color.Transparent
                    ) {
                        Tab(selected = topTab == 0, onClick = { topTab = 0 }, text = { Text("Feed") })
                        Tab(selected = topTab == 1, onClick = { topTab = 1 }, text = { Text("Collections") })
                    }
                    IconButton(onClick = { byChannelLayout = !byChannelLayout }) {''', '''                Column(modifier = Modifier.fillMaxWidth()) {
                    TabRow(
                        selectedTabIndex = topTab,
                        modifier = Modifier.fillMaxWidth(),
                        containerColor = Color.Transparent
                    ) {
                        Tab(selected = topTab == 0, onClick = { topTab = 0 }, text = { Text("Feed") })
                        Tab(selected = topTab == 1, onClick = { topTab = 1 }, text = { Text("Collections") })
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceEvenly,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                    IconButton(onClick = { byChannelLayout = !byChannelLayout }) {''')
replace(subscreen, '''                        Icon(Icons.Rounded.Settings, "Manage subscriptions")
                    }
                }
            }

            if (state.subscriptions.isEmpty()) {''', '''                        Icon(Icons.Rounded.Settings, "Manage subscriptions")
                    }
                    }
                }
            }

            if (state.subscriptions.isEmpty() && topTab == 0) {''')
replace(subscreen, '    onOpenImportExport: () -> Unit,\n    onUpdateSubscription:', '    onOpenImportExport: () -> Unit,\n    onFindChannels: () -> Unit,\n    onUpdateSubscription:')
replace(subscreen, '''                    Button(onClick = onOpenImportExport, modifier = Modifier.fillMaxWidth()) {
                        Text("Import OPML / JSON / CSV")
                    }''', '''                    Button(onClick = onFindChannels, modifier = Modifier.fillMaxWidth()) {
                        Text("Find Channels")
                    }
                    Button(onClick = onOpenImportExport, modifier = Modifier.fillMaxWidth()) {
                        Text("Import OPML / JSON / CSV")
                    }''')
# Find Channels opens a real search input rather than an unfocused empty results page.
chrome = "ui/components/BrandChrome.kt"
replace(chrome, "import androidx.compose.runtime.Composable", "import androidx.compose.runtime.Composable\nimport androidx.compose.runtime.LaunchedEffect")
replace(chrome, "import androidx.compose.ui.focus.onFocusChanged", "import androidx.compose.ui.focus.onFocusChanged\nimport androidx.compose.ui.focus.FocusRequester\nimport androidx.compose.ui.focus.focusRequester\nimport androidx.compose.ui.platform.LocalSoftwareKeyboardController")
replace(chrome, '''    onOpenProfile: () -> Unit
) {
    val extra = LocalFreeTubeColors.current
    val focusManager = LocalFocusManager.current
    var searchFocused by remember { mutableStateOf(false) }''', '''    onOpenProfile: () -> Unit,
    searchFocusRequest: Int = 0
) {
    val extra = LocalFreeTubeColors.current
    val focusManager = LocalFocusManager.current
    var searchFocused by remember { mutableStateOf(false) }
    val searchRequester = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    LaunchedEffect(searchFocusRequest) {
        if (searchFocusRequest > 0) {
            searchRequester.requestFocus()
            keyboard?.show()
        }
    }''')
replace(chrome, '''                                    .onFocusChanged { searchFocused = it.isFocused }
                                    .testTag("header_search_input")''', '''                                    .focusRequester(searchRequester)
                                    .onFocusChanged { searchFocused = it.isFocused }
                                    .testTag("header_search_input")''')
replace(main, '''    var showQuickActionSheet by remember { mutableStateOf(false) }''', '''    var showQuickActionSheet by remember { mutableStateOf(false) }
    var searchFocusRequest by remember { mutableStateOf(0) }''')
replace(main, '                                onOpenProfile = { viewModel.navigateTo(AppView.PROFILE) }','                                onOpenProfile = { viewModel.navigateTo(AppView.PROFILE) },\n                                searchFocusRequest = searchFocusRequest')
replace(main, '''                                        onOpenImportExport = { viewModel.setImportExportModalVisible(true) },
                                        onUpdateSubscription''', '''                                        onOpenImportExport = { viewModel.setImportExportModalVisible(true) },
                                        onFindChannels = { viewModel.navigateTo(AppView.CHANNELS) },
                                        onUpdateSubscription''')
replace(main, 'onOpenSearch = { viewModel.navigateTo(AppView.SEARCH) }', '''onOpenSearch = {
                                            viewModel.navigateTo(AppView.SEARCH)
                                            searchFocusRequest++
                                        }''')
# Do not represent a provider failure as a definite voluntary cancellation.
replace(vm, 'authStatusMessage = "Sign-in cancelled. Stayed in local session."', 'authStatusMessage = "Google sign-in did not complete. If you selected an account, the APK signing certificate may need Firebase registration. You can continue as a guest."')
print("Applied follow-up touch, subscription layout and sign-in feedback fixes.")
