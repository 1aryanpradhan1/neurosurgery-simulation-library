async function readCatalog(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(path + ' returned ' + response.status);
    return response.json();
}

Promise.all([readCatalog('catalog.json'), readCatalog('assets/simulations.json')])
    .then(([groups, simulations]) => mountLibrary(groups, simulations))
    .catch(error => {
        document.querySelector('#list').textContent = 'Unable to load procedures. Refresh the page to retry.';
        console.error(error);
    });

function mountLibrary(groups, simulations) {
    const procedures = Object.entries(groups).flatMap(([group, names]) =>
        names.map(name => ({name, group, title: simulations[name]?.title ?? name})));
    const list = document.querySelector('#list');
    const filters = document.querySelector('#filters');
    const search = document.querySelector('#search');
    const modal = document.querySelector('#modal');
    const options = document.querySelector('#modal-options');
    const action = document.querySelector('#modal-action');
    const allProcedures = 'All Procedures';
    const onLibraryPage = document.body.dataset.page === 'procedures';
    const originPage = onLibraryPage ? 'procedures' : 'home';
    const previewLimit = 6;
    let selectedGroup = allProcedures;
    let expanded = false;

    function draw() {
        filters.innerHTML = '<p class="eyebrow">Specialties</p>' +
            [allProcedures, ...Object.keys(groups)].map(group => {
                const count = groups[group]?.length ?? procedures.length;
                return `<button class="filter ${selectedGroup === group ? 'active' : ''}" data-group="${group}">${group} <span>${count}</span></button>`;
            }).join('');

        const query = search.value.toLowerCase().trim();
        const items = procedures.filter(({name, title, group}) =>
            (selectedGroup === allProcedures || group === selectedGroup) &&
            `${title} ${group} ${simulations[name]?.keywords ?? ''}`.toLowerCase().includes(query));
        items.sort((a, b) => Number(Object.hasOwn(simulations, b.name)) - Number(Object.hasOwn(simulations, a.name)));

        document.querySelector('#heading').textContent = selectedGroup;
        document.querySelector('#count').textContent = items.length + ' procedures';
        const shown = expanded ? items : items.slice(0, previewLimit);
        list.innerHTML = shown.map(({name, title, group}) => {
            const available = Object.hasOwn(simulations, name);
            return `<button type="button" class="row" data-name="${name}"><span><strong>${title}</strong><small>${group}</small></span><span class="pill ${available ? 'live' : ''}">${available ? 'Available' : 'Coming soon'} &nbsp; ↗</span></button>`;
        }).join('') || '<p class="results">No procedures match your search.</p>';

        if (items.length > previewLimit) {
            const more = document.createElement('button');
            more.className = 'show-more';
            more.textContent = onLibraryPage
                ? (expanded ? 'Show less' : 'Show all ' + items.length + ' procedures')
                : 'Show all procedures ↗';
            more.onclick = () => {
                if (onLibraryPage) {
                    expanded = !expanded;
                    draw();
                } else {
                    location.href = 'procedures.html';
                }
            };
            list.append(more);
        }
    }

    function openDetail(name) {
        const {group, title} = procedures.find(procedure => procedure.name === name);
        const simulation = simulations[name];
        document.querySelector('#modal-group').textContent = group;
        document.querySelector('#modal-title').textContent = title;
        document.querySelector('#modal-description').textContent = simulation
            ? simulation.variants?.length
                ? 'Choose a starting configuration, then open the interactive guide.'
                : 'Open the interactive anatomy and operative guide.'
            : 'Explore the planned procedure and select a starting variant.';

        const variants = simulation ? (simulation.variants ?? []) : [['Approach', '', [['Standard', ''], ['Alternative', '']]]];
        options.innerHTML = variants.map(([label, parameter, choices]) =>
            `<div class="eyebrow">${label}</div><div class="options" data-parameter="${parameter}">${choices.map(([text, value], index) =>
                `<button type="button" class="opt ${index === 0 ? 'selected' : ''}" data-value="${value}">${text}</button>`
            ).join('')}</div>`
        ).join('');

        if (simulation) {
            action.innerHTML = `<a class="launch" href="${simulation.url}?from=${originPage}">Open simulation</a>${variants.length ? '<p class="note">Your selected options will open in the guide.</p>' : ''}`;
            const launch = action.querySelector('a');
            launch.onclick = () => {
                const params = new URLSearchParams({ from: originPage });
                for (const button of options.querySelectorAll('.opt.selected')) {
                    params.set(button.parentElement.dataset.parameter, button.dataset.value);
                }
                launch.href = simulation.url + '?' + params;
            };
        } else {
            action.innerHTML = '<div class="launch muted-button">Simulation Coming Soon</div>';
        }
        modal.showModal();
    }

    filters.onclick = event => {
        const button = event.target.closest('[data-group]');
        if (button) {
            selectedGroup = button.dataset.group;
            expanded = false;
            draw();
        }
    };
    search.oninput = () => {
        expanded = false;
        draw();
    };
    list.onclick = event => {
        const button = event.target.closest('[data-name]');
        if (button) openDetail(button.dataset.name);
    };
    options.onclick = event => {
        const button = event.target.closest('.opt');
        if (button) {
            button.parentElement.querySelector('.selected').classList.remove('selected');
            button.classList.add('selected');
        }
    };
    document.querySelectorAll('[data-procedure]').forEach(button => {
        button.onclick = () => openDetail(button.dataset.procedure);
    });
    modal.querySelector('.close').onclick = () => modal.close();
    draw();
}
