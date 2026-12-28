// Shared navigation and study state. Clinical keys and text belong to the guide.
window.guideStudy = (() => {
    function indexPhases(phases, steps) {
        const starts = new Map(phases.map(([, id], i) => [id, i]));
        let phase = -1;
        const indices = steps.map(({ id }) => {
            if (starts.has(id) && starts.get(id) !== ++phase)
                throw new Error('Out-of-order phase at ' + id);
            if (phase < 0) throw new Error('Missing initial phase at ' + id);
            return phase;
        });
        if (phase !== phases.length - 1) throw new Error('Missing phase in this configuration');
        return indices;
    }

    function sequenceQuestion(count, stage, random = Math.random) {
        if (count < 2 || stage < 0 || stage >= count) return null;
        const next = stage < count - 1;
        const answer = stage + (next ? 1 : -1);
        const candidates = [answer];
        for (let d = 1; d < count && candidates.length < 3; d++) {
            for (const i of [answer - d, answer + d]) {
                if (i >= 0 && i < count && i !== stage && candidates.length < 3) candidates.push(i);
            }
        }
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }
        return { next, answer, candidates };
    }

    function readMemory(key) {
        let saved;
        try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* storage is optional */ }
        const entries = list => Array.isArray(list)
            ? list.filter(item => typeof item?.url === 'string' && typeof item.title === 'string') : [];
        return {
            pins: entries(saved?.pins), missed: entries(saved?.missed),
            last: typeof saved?.last === 'string' ? saved.last : ''
        };
    }

    function saveMemory(key, {pins, missed, last}, origin) {
        try { localStorage.setItem(key, JSON.stringify({pins, missed, last})); } catch {}
        const query = new URLSearchParams(last);
        if (origin) query.set('from', origin);
        try { history.replaceState(null, '', '?' + query); } catch {}
    }

    // Keep all three study modes on the same active card. Only the optional,
    // locally authored teaching supplement contains markup.
    function renderLesson({card, steps, stage, mode, senior, prompt, explanation,
                           supplement, title, linkTitle, onMiss}) {
        document.querySelector('#studyWork')?.remove();
        document.querySelectorAll('#steps .concealed').forEach(c => c.classList.remove('concealed'));
        const el = (tag, text) => {
            const node = document.createElement(tag);
            if (text !== undefined) node.textContent = text;
            return node;
        };
        const learn = mode === 'Learn';
        const quiz = mode === 'Test' && sequenceQuestion(steps.length, stage);
        const heading = senior ? 'Judgment & complications' : 'Anatomy & rationale';
        const work = el('div'), task = el('div'), question = el('div'), response = el('div');
        work.id = 'studyWork';
        task.className = 'studyPrompt';
        question.id = 'question';
        response.id = 'response';
        response.setAttribute('aria-live', 'polite');
        task.append(el('b', learn ? 'Look for' : quiz ? 'Sequence check' : 'Talk through this step'), question);
        work.append(task, response);
        card.querySelector(learn ? ':scope > p' : '.step-heading').after(work);
        card.classList.toggle('concealed', !learn);
        const explain = target => {
            target.append(el(learn ? 'summary' : 'h4', heading), el('p', explanation));
            if (supplement) target.insertAdjacentHTML('beforeend', supplement);
        };
        const reveal = () => {
            card.classList.remove('concealed');
            response.replaceChildren();
            explain(response);
            response.append(el('h4', 'Step summary'));
        };
        if (quiz) {
            const {next, answer, candidates} = quiz;
            question.textContent = next ? 'Which step follows in this configuration?'
                : 'Which step came immediately before this one?';
            for (const i of candidates) {
                const choice = el('button', title(steps[i].title));
                choice.type = 'button';
                question.append(choice);
                choice.onclick = () => {
                    onMiss(i !== answer);
                    if (i !== answer) {
                        choice.disabled = true;
                        response.textContent = 'Try again. This belongs to step ' + String(i + 1).padStart(2, '0') + '.';
                        return;
                    }
                    question.querySelectorAll('button').forEach(button => button.disabled = true);
                    choice.className = 'correct';
                    reveal();
                    response.prepend(el('h4', 'Correct · ' + linkTitle(answer)), el('p', steps[answer].body));
                };
            }
        } else {
            question.textContent = prompt;
            if (learn) {
                const detail = el('details');
                explain(detail);
                work.append(detail);
            } else {
                const button = el('button', 'Reveal explanation');
                button.id = 'reveal';
                button.type = 'button';
                button.onclick = () => { button.remove(); reveal(); };
                question.append(button);
            }
        }
    }

    return Object.freeze({ renderLesson, indexPhases, sequenceQuestion, readMemory, saveMemory });
})();
