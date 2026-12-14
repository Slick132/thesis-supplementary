/* The same diagrams appear at different points in the search. Keep experiment
   data in arch-data.js and organise the views by the comparisons in the thesis. */
(function () {
  'use strict';
  const specs = new Map(window.ARCHITECTURES.map(s => [s.id, s]));
  const fmt = window.ArchEngine.fmt;
  const get = id => document.getElementById(id);
  const final = 'depth-dilated-4-final';
  const vae = 'vae-final-strided-6';
  const shared = 'stage1-single-head';
  const hybrid = 'hybrid-sequential';
  const topologies = [[shared, 'Single-head · Shared'], ['stage1-multi-head', 'Multi-head · Per variable']];
  const operators = [
    ['strided-baseline', 'Strided baseline'], ['dilated-a', 'Dilated A'],
    ['dilated-b', 'Dilated B'], ['dilated-c', 'Dilated C'],
    ['dilated-d', 'Dilated D'], [hybrid, 'Sequential hybrid'],
    ['parallel-concat', 'Parallel concat'], ['parallel-sum', 'Parallel sum']
  ];
  const pipelines = [['det', 'Deterministic'], ['vae', 'Variational']];
  const phases = [
    ['depth', 'Depth'], ['width', 'Width'], ['training', 'Training settings'],
    ['latent', 'Latent size'], ['kernel', 'Kernel size']
  ];

  function variants(pipeline, phase) {
    const det = pipeline === 'det';
    const reference = det ? final : vae;
    if (phase === 'depth') {
      return det ? [[hybrid, '3 + 3 · Stage 2'], ['depth-strided-2', '2 + 3'], ['depth-strided-4', '4 + 3'],
        ['depth-dilated-2', '3 + 2'], [final, '3 + 4 · Retained']]
        : [2, 3, 4, 5, 6, 7, 8].map(n => n === 6 ? [vae, '6 · Retained'] : ['vae-depth-' + n, String(n)]);
    }
    if (phase === 'width') {
      return [[det ? 'width-narrow-det' : 'vae-width-narrow', 'Narrow · 0.5×'],
        [reference, 'Original · 1×'], [det ? 'width-wide-det' : 'vae-width-wide', 'Wide · 1.5×']];
    }
    if (phase === 'training') return [];
    const latent = phase === 'latent';
    return (latent ? [3, 5, 7, 10] : [3, 7, 15, 30]).map(n => {
      const ref = n === (latent ? 5 : 7);
      const id = (det ? '' : 'vae-') + (latent ? 'latent-z' : 'kernel-') + n + (det ? '-det' : '');
      return [ref ? reference : id, (latent ? 'z = ' : 'k = ') + n + (ref ? ' · Retained' : '')];
    });
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function trajectoryTable(spec) {
    var layers = (spec.layers || []).concat(spec.layersB || []);
    if (!layers.length) return null;
    var par = !!spec.parallel;
    var scroll = el('div', 'table-scroll');
    var t = el('table');
    var thead = el('thead');
    var hr = el('tr');
    var heads = par
      ? ['Layer', 'Branch', 'Operator', 'Channels', 'Kernel', 'Dilation', 'Length out', 'Receptive field']
      : ['Layer', 'Operator', 'Channels', 'Kernel', 'Dilation', 'Length out', 'Receptive field'];
    var numFrom = par ? 3 : 2;
    heads.forEach(function (h, i) {
      var th = el('th', i >= numFrom ? 'num' : null, h);
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    t.appendChild(thead);
    var tb = el('tbody');
    var inputRow = el('tr');
    var inputCells = ['input', 'raw series', '6', '', '', fmt(window.INPUT_LEN), '1'];
    if (par) inputCells.splice(1, 0, '');
    inputCells.forEach(function (c, j) {
      inputRow.appendChild(el('td', j >= numFrom ? 'num' : null, c));
    });
    tb.appendChild(inputRow);

    var counters = {};
    layers.forEach(function (l) {
      var br = l.branch === 'branch-b' ? 'B' : (l.branch === 'branch-a' ? 'A' : 'main');
      counters[br] = (counters[br] || 0) + 1;
      var tr = el('tr');
      var cells = [
        String(counters[br]),
        l.type === 'strided' ? 'strided, s=2' : 'dilated, s=1',
        String(l.width),
        String(l.k),
        String(l.d),
        fmt(l.len),
        fmt(l.rf)
      ];
      if (par) cells.splice(1, 0, br === 'B' ? 'B, dilated path' : 'A, strided path');
      cells.forEach(function (c, j) { tr.appendChild(el('td', j >= numFrom ? 'num' : null, c)); });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    scroll.appendChild(t);
    return scroll;
  }

  function fold(title) {
    const d = el('details', 'model-detail');
    d.append(el('summary', null, title));
    return d;
  }

  // The even kernel with padding 14 shortens each stride-two output by
  // rounding down. Use the lengths documented for this candidate's bridge.
  function diagramSpec(spec) {
    if (spec.id !== 'vae-kernel-30' && spec.id !== 'kernel-30-det') return spec;
    let length = window.INPUT_LEN;
    const layers = spec.layers.map(layer => {
      if (layer.type === 'strided') length = Math.floor(length / 2);
      return {...layer, len:length};
    });
    return {...spec, layers};
  }

  function showModel(host, spec, pipeline) {
    const card = el('article', 'arch-card');
    card.id = 'arch-' + spec.id;
    const wrap = el('div', 'canvas-wrap');
    const canvas = el('canvas', 'arch' + (spec.heads === 6 ? ' tall' : spec.parallel ? ' mid' : ''));
    const cols = window.ArchEngine.buildColumns(spec);
    const minWidth = Math.max(cols.top.length, cols.bot.length) * (spec.parallel ? 82 : 75) + (cols.multi ? 96 : 32);
    canvas.style.minWidth = minWidth + 'px';
    canvas.setAttribute('role', 'img');
    wrap.tabIndex = 0;
    wrap.append(canvas);

    const controls = el('div', 'controls');
    const button = el('button', null, 'Pause');
    const range = el('input');
    Object.assign(range, {type: 'range', min: 0, max: 1000, value: 0});
    range.setAttribute('aria-label', 'Animation position for ' + spec.name);
    const label = el('span', 'phase-label');
    controls.append(button, range, label);

    const info = el('div', 'model-info');
    const title = operators.find(([id]) => id === spec.id);
    const context = host.parentElement.id;
    const choice = context === 'stage2' ? title[1] :
      context === 'stage1' ? (spec.heads === 6 ? 'Multi-head encoder' : 'Single-head encoder') :
      context === 'final-model' ? 'Final architecture' :
      get('variants').querySelector('[aria-pressed="true"]').textContent;
    info.append(el('h3', '', choice));
    const guide = el('a', null, 'Diagram guide');
    guide.href = '#diagram-guide';
    info.append(guide);
    const descriptions = {
      'strided-baseline': 'The shared encoder from Stage 1 halves the sequence length at each of six strided layers.',
      'dilated-a': 'Six dilated layers keep the full time axis. Global average pooling takes the mean of each feature map over all 6,935 days.',
      'dilated-b': 'A single linear layer maps the flattened sequence directly to the latent vector. The projection has 1,775,360 inputs.',
      'dilated-c': 'Six strided layers follow the six dilated layers, shortening the sequence from 6,935 to 109 steps.',
      'dilated-d': 'Adaptive average pooling reduces each feature map from 6,935 to 109 steps before the bridge.',
      'parallel-sum': 'The strided and dilated branches each have a separate bridge. The model adds the two five-dimensional embeddings.',
      'parallel-concat': 'A 1 × 1 convolution reduces the concatenated feature maps from 256 to 128 channels before a shared bridge.',
      'stage1-single-head': 'One stack of six strided layers processes all six climate variables together. It reduces 6,935 daily values per variable to a sequence of length 109.',
      'stage1-multi-head': 'Each variable passes through its own stack of six strided layers. Joining the six outputs gives the bridge 167,424 inputs.',
      'vae-depth-3': 'Three strided layers produce 128 feature maps of length 867. The bridge receives 110,976 inputs.',
      'vae-depth-2': 'Two strided layers leave a sequence of length 1,734. The bridge receives 110,976 inputs.',
      'vae-final-strided-6': 'The six-layer strided encoder predicts the mean and log variance for each of the five latent dimensions.'
    };
    const tagline = descriptions[spec.id] || spec.tagline.replace(/^depth_dilated_4/, 'The three-strided, four-dilated model');
    canvas.setAttribute('aria-label', spec.name + '. ' + tagline);
    card.append(info, el('p', 'arch-tagline', tagline), wrap, controls);
    if (spec.parallel) {
      const link = el('a', 'fusion-link', 'Compare the two fusion methods ↓');
      link.href = '#parallel-fusion';
      card.append(link);
    }

    const scores = el('div', 'scores');
    const metrics = spec.metrics;
    const addScore = (name, value) => {
      const line = el('span', '', name + ' ');
      line.append(el('b', '', value.toFixed(4)));
      scores.append(line);
    };
    if (metrics.mean_fvu_det != null) {
      addScore(spec.pipeline === 'both' && !pipeline ? 'Deterministic FVU' : 'Validation FVU', metrics.mean_fvu_det);
    }
    if (metrics.mean_fvu_vae != null && pipeline !== 'det') {
      addScore(spec.pipeline === 'both' ? 'Variational FVU' : 'Validation FVU', metrics.mean_fvu_vae);
    }
    const compare = el('a', '', context === 'final-model' ? 'Explore test sites ↓' : 'Compare results ↓');
    compare.href = '#' + (context === 'stage3' ? resultId() : context === 'stage2' ?
      'results-stage2-results' : context === 'stage1' ? 'results-stage1' : 'recon-viewer');
    scores.title = 'Channel-mean fraction of variance unexplained on the validation set. Lower values indicate more accurate reconstruction.';
    scores.append(compare);
    card.append(scores);

    const details = fold('Layer dimensions and receptive fields');
    const stats = el('dl', 'specs');
    function stat(name, value) {
      if (value == null) return;
      const pair = el('div');
      pair.append(el('dt', '', name), el('dd', '', value));
      stats.append(pair);
    }
    stat('Receptive field', (spec.parallel ? '91 / ' : '') + fmt(spec.rf) + ' days');
    stat(spec.id === 'parallel-sum' ? 'Bridge input per branch' : 'Bridge input', fmt(spec.bridgeIn));
    stat('Latent dimensions', spec.z);
    if (spec.paramsDet) stat(spec.paramsVae && !pipeline ? 'Deterministic parameters' : 'Parameters', fmt(spec.paramsDet));
    if (spec.paramsVae && pipeline !== 'det') stat(spec.paramsDet ? 'Variational parameters' : 'Parameters', fmt(spec.paramsVae));
    details.append(stats, trajectoryTable(spec));
    if (spec.parallel) details.append(el('p', 'fig-note',
      'The illustrated dilation schedule of 2, 4, 8, 16, 32 and 64 is inferred from the reported 757-day receptive field.'));
    card.append(details);
    if (context === 'stage1') {
      const notes = fold('Why the single-head encoder was retained · Section 6.4.1');
      const validation = el('div', 'scores');
      validation.append(el('span', '', 'Deterministic ' + (spec.heads === 6 ? 'multi-head' : 'single-head') + ' · Validation'));
      const rank = el('span', '', 'Effective-rank ratio ');
      rank.append(el('b', '', metrics.erank_det.toFixed(3)));
      const condition = el('span', '', 'Condition number ');
      condition.append(el('b', '', metrics.kappa_det.toFixed(1)));
      validation.append(rank, condition);
      notes.append(validation, el('p', '',
        'The deterministic multi-head model reconstructed more accurately, but required approximately six times as many parameters and produced a lower effective-rank ratio and a higher condition number. ' +
        'The single-head model led on the remaining latent and cluster diagnostics and was therefore retained. ' +
        'The two variational topologies were closer, but the smaller reconstruction advantage of the multi-head VAE did not justify the same six-fold parameter increase. ' +
        'The single-head VAE was also retained.'));
      card.append(notes);
    } else if (spec.why && !(pipeline && spec.id === hybrid)) {
      const notes = fold('Selection notes for this design');
      const sections = spec.why.split(/(?=Variational: |Variational metrics: |Per-channel validation FVU: |Deterministic block-level parameters: )/);
      sections.forEach(text => notes.append(el('p', '', text)));
      card.append(notes);
    }
    host.replaceChildren(card);

    const hint = el('span', 'scroll-hint', 'Scroll horizontally to follow the diagram ↔');
    wrap.after(hint);
    const observer = new ResizeObserver(() => { hint.hidden = wrap.scrollWidth <= wrap.clientWidth; });
    observer.observe(wrap);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const opts = {
      speed: 0.9, autoplay: !reduced,
      onProgress(frac, node) {
        range.value = String(Math.round(frac * 1000));
        label.textContent = node ? [node.label, node.sub].filter(Boolean).join('  ') : '';
      }
    };
    const ctrl = window.ArchEngine.mount(canvas, spec, opts);
    function playback(play) {
      opts.autoplay = play;
      button.textContent = play ? 'Pause' : 'Play';
      if (play) ctrl.play();
      else ctrl.pause();
    }
    if (reduced) { playback(false); ctrl.seek(1); }
    button.onclick = () => playback(!opts.autoplay);
    range.oninput = () => { playback(false); ctrl.seek(range.value / 1000); };
    return {destroy() { observer.disconnect(); ctrl.destroy(); }};
  }

  const root = document.querySelector('main');
  const stageIds = ['stage1', 'stage2', 'stage3', 'final-model'];
  const state = { stage1: shared, stage2: 'strided-baseline', stage3: hybrid, pipeline: 'det', phase: 'depth' };
  let current = '';
  let player;

  function choices(id, entries, selected, select) {
    const group = get(id);
    group.replaceChildren(...entries.map(([key, name], index) => {
      const b = el('button', '', name);
      if (id === 'operators') b.prepend(el('span', '', String(index + 1)));
      b.dataset.key = key;
      b.setAttribute('aria-pressed', String(key === selected));
      b.onclick = () => {
        if (b.getAttribute('aria-pressed') === 'true') return;
        select(key);
        const focused = group.querySelector('button[data-key="' + key + '"]');
        if (focused) focused.focus({preventScroll:true});
      };
      return b;
    }));
  }

  function resultId() {
    return 'stage3-' + state.pipeline + '-' + (state.phase === 'width' ? 'depth' : state.phase);
  }

  function refinement() {
    const det = state.pipeline === 'det';
    const descriptions = {
      depth: det ? 'Each pair gives the number of strided layers followed by the number of dilated layers. The 3 + 3 model came from Stage 2.'
        : 'Each number gives the depth of the strided encoder. The six-layer model came from Stage 2.',
      width: 'The width controls the number of channels in each convolutional layer.',
      training: 'The architecture stayed fixed while the training settings varied. These additional results supplement Table 6.8.',
      latent: 'The latent size z is the number of values used to represent one site.',
      kernel: 'The kernel size k is the number of weights applied along the time axis at each position.'
    };
    get('phase-description').textContent = descriptions[state.phase];
    get('refinement-link').href = '#' + resultId();
    get('refinement-link').textContent = state.phase === 'training' ? 'Training results ↓' : 'View results · Table 6.8 ↓';
    function change(key, val) {
      state[key] = val;
      state.stage3 = state.pipeline === 'vae' ? vae : state.phase === 'depth' ? hybrid : final;
      update('stage3');
    }
    choices('pipelines', pipelines, state.pipeline, val => change('pipeline', val));
    choices('phases', phases, state.phase, val => change('phase', val));
    choices('variants', variants(state.pipeline, state.phase), state.stage3, val => {
      state.stage3 = val;
      update('stage3');
    });
    get('variants').hidden = state.phase === 'training';
    get('stage3').querySelector('.model-host').after(get('results-stage3-' + state.pipeline));
    if (state.phase === 'training') reveal(get(resultId()));
  }

  // Highlight the corresponding rows without changing the published values.
  function markRows(stage, id) {
    const mark = row => {
      if (!row) return;
      row.classList.add('matching');
      row.setAttribute('aria-current', 'true');
      const caption = row.closest('table').createCaption();
      caption.className = 'match-note';
      caption.textContent = stage === 'stage1'
        ? 'The two shaded rows show the selected encoder in the deterministic and variational pipelines.'
        : 'The shaded row matches the selected diagram.';
    };
    if (stage === 'stage1') {
      const table = get('results-stage1').querySelector('tbody');
      const pos = topologies.findIndex(row => row[0] === id);
      mark(table.rows[pos]);
      mark(table.rows[pos + 2]);
    } else if (stage === 'stage2') {
      const pos = operators.findIndex(row => row[0] === id);
      get(stage).querySelectorAll('tbody').forEach(body => mark(body.rows[pos]));
    } else if (stage === 'stage3') {
      const rows = get(resultId()).querySelector('tbody').rows;
      const pos = variants(state.pipeline, state.phase).findIndex(row => row[0] === id);
      const offset = state.phase === 'width' ? variants(state.pipeline, 'depth').length : 0;
      mark(rows[pos + offset]);
    }
  }

  function render(stage) {
    if (player) player.destroy();
    root.querySelectorAll('.matching').forEach(row => {
      row.classList.remove('matching');
      row.removeAttribute('aria-current');
    });
    root.querySelectorAll('.match-note').forEach(note => note.remove());
    player = null;
    current = stage;
    for (const id of stageIds) {
      get(id).hidden = id !== stage;
      get(id).querySelector('.model-host').replaceChildren();
      const link = root.querySelector('.stages a[href="#' + id + '"]');
      if (id === stage) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (stage === 'stage1') {
      choices('topologies', topologies, state.stage1, id => { state.stage1 = id; update(stage); });
    } else if (stage === 'stage2') {
      choices('operators', operators, state.stage2, id => { state.stage2 = id; update(stage); });
      get('parallel-fusion').hidden = !specs.get(state.stage2).parallel;
    } else if (stage === 'stage3') {
      refinement();
      if (state.phase === 'training') return;
    }
    const spec = specs.get(stage === 'final-model' ? final : state[stage]);
    markRows(stage, spec.id);
    player = showModel(get(stage).querySelector('.model-host'), diagramSpec(spec), stage === 'stage3' ? state.pipeline : null);
  }

  function update(stage) {
    // Store the selected view in the URL without adding a history entry for each button.
    const hash = stage === 'stage3' ?
      [stage, state.pipeline, state.phase, state.stage3].join('/') : 'arch-' + state[stage];
    history.replaceState(null, '', '#' + hash);
    get(stage).querySelectorAll('details[open]').forEach(d => { d.open = false; });
    render(stage);
  }

  function reveal(target) {
    for (let n = target; n && n !== root; n = n.parentElement) {
      if (n.tagName === 'DETAILS') n.open = true;
    }
  }

  function locateModel(id) {
    if (id === final) return 'final-model';
    if (topologies.some(row => row[0] === id)) { state.stage1 = id; return 'stage1'; }
    if (operators.some(row => row[0] === id)) { state.stage2 = id; return 'stage2'; }
    for (const [p] of pipelines) {
      for (const [phase] of phases) {
        if (variants(p, phase).some(row => row[0] === id)) {
          Object.assign(state, {pipeline: p, phase, stage3: id});
          return 'stage3';
        }
      }
    }
    return 'stage1';
  }

  function navigate(initial) {
    const hash = location.hash.slice(1);
    const target = get(hash);
    let stage = target?.closest('.stage')?.id || current || 'stage1';
    if (!hash) stage = 'stage1';
    if (hash.startsWith('arch-') && specs.has(hash.slice(5))) {
      stage = locateModel(hash.slice(5));
    } else if (hash.startsWith('stage3/')) {
      const [,p,phase,id] = hash.split('/');
      if (pipelines.some(r => r[0] === p) && phases.some(r => r[0] === phase) &&
          (phase === 'training' || variants(p, phase).some(r => r[0] === id))) {
        Object.assign(state, {pipeline:p, phase, stage3:id});
        stage = 'stage3';
      }
    } else if (hash === 'parallel-fusion') {
      if (!specs.get(state.stage2).parallel) state.stage2 = 'parallel-concat';
    } else if (stage === 'stage3' && target?.closest('.results')) {
      const p = target.closest('.results').id.endsWith('vae') ? 'vae' : 'det';
      const phase = target.classList.contains('comparison') ? hash.split('-')[2] : 'depth';
      if (state.pipeline !== p || resultId() !== hash) {
        Object.assign(state, {pipeline:p, phase, stage3:p === 'vae' ? vae : phase === 'depth' ? hybrid : final});
      }
    }
    const guide = target?.closest('.guide');
    root.querySelectorAll('.guide').forEach(d => { d.open = d === guide; });
    if (!guide && stage !== current) {
      get(stage).querySelectorAll('details[open]').forEach(d => { d.open = false; });
    }
    if (!guide || !current) render(stage);
    if (!hash) return;
    let dest = get(hash) || get(stage);
    if (dest.classList.contains('arch-card')) dest = get(stage);
    if (hash === 'recon-viewer') dest = get('test-sites');
    reveal(dest);
    if (!initial && dest === get(stage) && window.scrollY < 50 && innerWidth > 820) return;
    dest.scrollIntoView({behavior:'instant', block:'start'});
    if (!initial) {
      const focus = dest.querySelector(':scope > summary') || dest;
      if (focus === dest) dest.tabIndex = -1;
      focus.focus({preventScroll:true});
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    navigate(true);
    window.addEventListener('hashchange', () => navigate(false));
    root.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (link && link.hash === location.hash && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        event.preventDefault();
        navigate(false);
      }
    });
  });
})();
