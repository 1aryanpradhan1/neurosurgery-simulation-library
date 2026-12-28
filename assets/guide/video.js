// Per-guide closures keep playback, pending seeks and local files isolated.
window.bindGuideVideo = function ({operativeVideos, videoDirectory, currentStep, sequence,
                                   videoStepKey, activate, sourceLink, escape, refreshFigures, onResize}) {
    const $ = selector => document.querySelector(selector);
    const videoBox = $('#operativeVideoPanel');
    const noop = () => {};
    if (!Object.keys(operativeVideos).length) {
        videoBox?.remove();
        return {syncOperativeVideo: noop, refreshClip: noop, addOperativeVideoStill: noop};
    }
    videoBox.insertAdjacentHTML('beforeend', '<div id="clipTools"></div>');
    const operativeVideo = $('#operativeVideo');
    const operativeVideoSelect = $('#operativeVideoSelect');
    const localVideoUrls = new Map();
    const downloadedVideoUrls = new Map();

    function getOperativeVideoBlob(id) {
        if (localVideoUrls.has(id)) return Promise.resolve(localVideoUrls.get(id));
        if (!downloadedVideoUrls.has(id)) {
            const url = videoDirectory + operativeVideos[id].file;
            if(location.protocol==='file:') return Promise.resolve(url); const download = fetch(url).then(response => {
                if (!response.ok) throw Error('Video unavailable');
                return response.blob();
            }).then(blob => URL.createObjectURL(blob)).catch(error => {
                downloadedVideoUrls.delete(id);
                throw error;
            });
            downloadedVideoUrls.set(id, download);
        }
        return downloadedVideoUrls.get(id);
    }
    let operativeVideoId = '', pendingOperativeSeek = null, followingOperativeVideo = false;
    let resumeOperativeVideo = false;
    let lastOperativeTime = null, stepSeekTarget = null;



    function formatOperativeTime(seconds) {
        return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    }

    function applyOperativeSeek() {
        if (operativeVideo.readyState < 1 || pendingOperativeSeek === null) return;
        const source = operativeVideos[operativeVideoId];
        if (Math.abs(operativeVideo.duration - source.duration) > 2) {
            operativeVideo.pause();
            $('#operativeVideoStatus').textContent = 'This file has a different duration. Choose the matching original file to use timestamps.';
            pendingOperativeSeek = null;
            resumeOperativeVideo = false;
            return;
        }
        const seekable = operativeVideo.seekable;
        if (!operativeVideo.src.startsWith('blob:') &&
            (!seekable.length || seekable.end(seekable.length - 1) < pendingOperativeSeek)) {
            const id = operativeVideoId, sourceUrl = operativeVideo.src;
            const status = $('#operativeVideoStatus');
            status.textContent = 'Loading video for timestamp navigation…';
            getOperativeVideoBlob(id).then(url => {
                if (operativeVideoId !== id || operativeVideo.src !== sourceUrl) return;
                status.textContent = '';
                operativeVideo.src = url;
            }).catch(() => {
                if (operativeVideoId === id && operativeVideo.src === sourceUrl)
                    status.textContent = 'Load the matching MP4 from About.';
            });
            return;
        }
        if (Math.abs(operativeVideo.currentTime - pendingOperativeSeek) > .01) {
            stepSeekTarget = pendingOperativeSeek;
            operativeVideo.currentTime = pendingOperativeSeek;
        }
        pendingOperativeSeek = null;
        if (resumeOperativeVideo) {
            resumeOperativeVideo = false;
            operativeVideo.play().catch(() => {});
        }
    }

    function loadOperativeVideo(id) {
        operativeVideoId = id;
        lastOperativeTime = stepSeekTarget = null;
        const sourceUrl = localVideoUrls.get(id);
        operativeVideo.src = sourceUrl || videoDirectory + operativeVideos[id].file;
        if (!sourceUrl && downloadedVideoUrls.has(id)) {
            const requestedUrl = operativeVideo.src;
            getOperativeVideoBlob(id).then(url => {
                if (operativeVideoId === id && operativeVideo.src === requestedUrl) operativeVideo.src = url;
            }).catch(() => {});
        }
    }

    function syncOperativeVideo(preferredId = operativeVideoId) {
        const step = currentStep();
        if (!step) return;
        const key = videoStepKey(step);
        const choices = Object.entries(operativeVideos).flatMap(([id, source]) => {
            const clip = source.clips.find(([clipKey]) => clipKey === key);
            return clip ? [{ id, source, clip }] : [];
        });
        operativeVideoSelect.replaceChildren(...choices.map(({id, source}) => new Option(source.title, id)));
        operativeVideoSelect.hidden = choices.length < 2;
        $('#operativeVideoPlayer').hidden = false;
        if(!choices.length){
            if(!operativeVideoId) loadOperativeVideo(Object.keys(operativeVideos)[0]);
            operativeVideoSelect.replaceChildren(...Object.entries(operativeVideos).map(([id,src])=>new Option(src.title,id)));
            operativeVideoSelect.hidden=Object.keys(operativeVideos).length < 2;
            if(preferredId && preferredId!==operativeVideoId){
                const playing=!operativeVideo.paused;
                loadOperativeVideo(preferredId);
                if(playing) operativeVideo.play().catch(()=>{});
            }
            operativeVideoSelect.value=operativeVideoId;
        }
        const chosen = choices.find(choice => choice.id === preferredId) || choices[0];
        if (!chosen) {
            pendingOperativeSeek = null;
            resumeOperativeVideo = false;
            $('#operativeVideoTime').textContent = '';
            $('#operativeVideoStatus').textContent = operativeVideo.error
                ? 'Load the matching MP4 from About.' : '';
            return;
        }
        const {id, clip} = chosen;
        operativeVideoSelect.value = id;
        $('#operativeVideoTime').textContent = ' · ' + formatOperativeTime(clip[1]);
        $('#operativeVideoStatus').textContent = operativeVideoId === id && operativeVideo.error
            ? 'Load the matching MP4 from About.' : '';
        if (followingOperativeVideo) return;
        pendingOperativeSeek = clip[1];
        if (operativeVideoId !== id) {
            resumeOperativeVideo = !operativeVideo.paused || resumeOperativeVideo;
            loadOperativeVideo(id);
        }
        applyOperativeSeek();
    }

    function addOperativeVideoStill(panel, step) {
        const key = videoStepKey(step);
        const id = operativeVideoSelect.value;
        const source = operativeVideos[id];
        const clip = source?.clips.find(([clipKey]) => clipKey === key);
        if (!clip) return;
        const [, time, , caption] = clip;

        const figure = document.createElement('figure');
        figure.className = 'source-figure';
        figure.hidden = true;
        panel.querySelector('h2').after(figure);
        getOperativeVideoBlob(id).then(url => {
            if (!figure.isConnected) return;
            const frameVideo = document.createElement('video');
            frameVideo.preload = 'auto';
            frameVideo.muted = true;
            frameVideo.addEventListener('loadedmetadata', () => {
                if (Math.abs(frameVideo.duration - source.duration) <= 2) frameVideo.currentTime = time;
            }, { once: true });
            frameVideo.addEventListener('seeked', () => {
                if (!figure.isConnected) return;
                const frame = document.createElement('canvas');
                frame.width = frameVideo.videoWidth;
                frame.height = frameVideo.videoHeight;
                frame.setAttribute('role', 'img');
                frame.setAttribute('aria-label', caption);
                frame.getContext('2d').drawImage(frameVideo, 0, 0);
                const credit = document.createElement('figcaption');
                credit.innerHTML = `<p><strong>${formatOperativeTime(time)} · ${escape(caption)}</strong></p>
                    <p class="figure-credit">${sourceLink(source.url, source.credit)}</p>`;
                figure.append(frame, credit);
                figure.hidden = false;
            }, { once: true });
            frameVideo.src = url;
        }).catch(() => {});
    }

    function followOperativeVideo(manualSeek = false) {
        if (!operativeVideoId || operativeVideo.seeking || pendingOperativeSeek !== null ||
            $('#operativeVideoPlayer').hidden || Math.abs(operativeVideo.duration - operativeVideos[operativeVideoId].duration) > 2) return;
        const current = operativeVideo.currentTime;
        const previous = lastOperativeTime;
        lastOperativeTime = current;
        const clips = operativeVideos[operativeVideoId].clips;
        const clip = manualSeek
            ? clips.find(([, start, end]) => current >= start && current < end)
            : clips.findLast(([, start]) => previous !== null && start > previous && start <= current);
        if (!clip || clip[0] === videoStepKey(currentStep())) return;
        const index = sequence().findIndex(step => videoStepKey(step) === clip[0]);
        if (index < 0) return;
        followingOperativeVideo = true;
        try { activate(index); } finally { followingOperativeVideo = false; }
    }

    operativeVideoSelect.addEventListener('change', () => {
        syncOperativeVideo(operativeVideoSelect.value); refreshClip();
        refreshFigures();
    });
    operativeVideo.addEventListener('loadedmetadata', applyOperativeSeek);
    operativeVideo.addEventListener('seeked', () => {
        const fromGuide = stepSeekTarget !== null && Math.abs(operativeVideo.currentTime - stepSeekTarget) < .1;
        stepSeekTarget = null;
        if (fromGuide) lastOperativeTime = operativeVideo.currentTime;
        else followOperativeVideo(true);
    });
    operativeVideo.addEventListener('timeupdate', () => {
        if (!operativeVideo.paused && stepSeekTarget === null) followOperativeVideo();
    });
    operativeVideo.addEventListener('error', () => {
        resumeOperativeVideo = false;
        if (!$('#operativeVideoPlayer').hidden)
            $('#operativeVideoStatus').textContent = 'Load the matching MP4 from About.';
    });
    $('#operativeVideoFile').addEventListener('change', event => {
        const file = event.target.files[0];
        if (!file || !operativeVideoId) return;
        if (localVideoUrls.has(operativeVideoId)) URL.revokeObjectURL(localVideoUrls.get(operativeVideoId));
        localVideoUrls.set(operativeVideoId, URL.createObjectURL(file));
        event.target.value = '';
        loadOperativeVideo(operativeVideoId);
        syncOperativeVideo();
        refreshFigures();
    });
    $('#operativeVideoPanel').addEventListener('toggle', () => {
        if (!videoBox.open) operativeVideo.pause();
        onResize();
    });

    function refreshClip(){
      const source=operativeVideos[operativeVideoId];
      const clipRange=source?.clips.find(c=>c[0]===videoStepKey(currentStep()));
      $('#clipTools').innerHTML=source?'<span><a target="_blank" rel="noopener" href="'+escape(source.url)+'">'+escape(source.title)+'</a> · '+(clipRange?escape(clipRange[3]):'Full video · No timestamp for this step')+'</span>':'';
    }

    return {syncOperativeVideo, refreshClip, addOperativeVideoStill, formatOperativeTime,
        openVideo() { operativeVideo.pause(); videoBox.open = true; }};
};
