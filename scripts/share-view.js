// Shared views reference repository names so links survive changes to the catalog order.
const shareControls = ['search', 'category', 'status', 'feature', 'language', 'sort', 'dimension'];
function viewParameters(route = view) {
    if (route === 'commercial') return commercial.parameters();
    const params = new URLSearchParams();
    for (const id of shareControls) {
        const value = el(id).value;
        if (value && !(id === 'sort' && value === 'name') && !(id === 'dimension' && value === 'category')) {
            params.set(id, value);
        }
    }
    if (volume) params.set('volume', volume);
    if (stories.key()) params.set('segment', stories.key());
    if (stories.measure() === 'commits') params.set('measure', 'commits');
    if (route !== 'explore' && (el('perPage').value !== '6' || page)) params.set('perPage', el('perPage').value);
    if (page) params.set('page', String(page + 1));
    for (const repo of selected) params.append('compare', repo);
    const mapState = projectMap.exportState();
    if (mapState) params.set('map', mapState);
    return params;
}

function restoreView() {
    const params = new URLSearchParams(history.state?.query ?? location.search);
    if (location.hash === '#commercial') {
        commercial.restore(params);
        return;
    }
    for (const id of shareControls) {
        if (!params.has(id)) continue;
        const control = el(id);
        const value = params.get(id);
        if (id === 'search' || [...control.options].some(option => option.value === value)) {
            control.value = value;
        }
    }
    const names = new Set(projects.map(p => p.repo));
    for (const repo of params.getAll('compare')) {
        if (names.has(repo) && selected.size < 4) selected.add(repo);
    }
    volume = ranges.includes(params.get('volume')) ? params.get('volume') : '';
    const requestedPage = Number(params.get('page'));
    page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage - 1 : 0;
    // Older links used a fixed page size of 20.
    const size = params.get('perPage');
    el('perPage').value = ['6', '20', '40'].includes(size) ? size : page ? '20' : '6';
    projectMap.restoreState(params.get('map') || '');
    stories.restore(params.get('segment'), params.get('measure'));
}

async function copyView() {
    const url = new URL('https://erson.github.io/orchestration-atlas/');
    url.search = viewParameters().toString();
    url.hash = view === 'directory' && selected.size ? 'shortlist' : view;
    const status = el(view === 'commercial' ? 'toolShareStatus' : 'shareStatus');
    const input = el(view === 'commercial' ? 'toolShareFallback' : 'shareFallback');
    try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = 'Link copied.';
        input.hidden = true;
    } catch {
        input.value = url.href;
        input.hidden = false;
        input.focus();
        input.select();
        status.textContent = 'Copy the selected link.';
    }
}
