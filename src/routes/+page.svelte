<script lang="ts">
  import { onMount } from 'svelte';
  import {
    buildWorksheet,
    formatAnswer,
    operationLabel,
    problemCounts,
    worksheetFromHistory
  } from '$lib/generator';
  import { downloadAnswerKeyPdf, downloadWorksheetPdf } from '$lib/pdf';
  import {
    DEFAULT_SETTINGS,
    DIFFICULTY_RULES,
    OPERATIONS,
    type Difficulty,
    type HistoryEntry,
    type Operation,
    type OperationWeights,
    type Worksheet,
    type WorksheetSettings
  } from '$lib/types';

  type PresetName = 'balanced' | 'addition' | 'subtraction' | 'multiplication' | 'division' | 'custom';
  type DocumentView = 'worksheet' | 'answers';
  type ProblemSection = {
    operation: Operation;
    problems: Worksheet['problems'];
  };

  const HISTORY_KEY = 'practice-press-history-v1';
  const presets: Array<{
    id: Exclude<PresetName, 'custom'>;
    label: string;
    detail: string;
    weights: OperationWeights;
  }> = [
    {
      id: 'balanced',
      label: 'Balanced',
      detail: '25 each, sectioned',
      weights: { addition: 25, subtraction: 25, multiplication: 25, division: 25 }
    },
    {
      id: 'addition',
      label: 'Add',
      detail: '100 addition',
      weights: { addition: 100, subtraction: 0, multiplication: 0, division: 0 }
    },
    {
      id: 'subtraction',
      label: 'Subtract',
      detail: '100 subtraction',
      weights: { addition: 0, subtraction: 100, multiplication: 0, division: 0 }
    },
    {
      id: 'multiplication',
      label: 'Multiply',
      detail: '100 multiplication',
      weights: { addition: 0, subtraction: 0, multiplication: 100, division: 0 }
    },
    {
      id: 'division',
      label: 'Divide',
      detail: '100 division',
      weights: { addition: 0, subtraction: 0, multiplication: 0, division: 100 }
    }
  ];

  function copySettings(source: WorksheetSettings): WorksheetSettings {
    return {
      ...DEFAULT_SETTINGS,
      ...source,
      weights: { ...source.weights }
    };
  }

  let settings: WorksheetSettings = copySettings(DEFAULT_SETTINGS);
  let selectedPreset: PresetName = 'balanced';
  let generated: Worksheet = buildWorksheet(settings);
  let previewSeed = generated.seed;
  let previewCreatedAt = generated.createdAt;
  let activeDocument: DocumentView = 'worksheet';
  let history: HistoryEntry[] = [];
  let lookupCode = '';
  let lookupMessage = '';
  let copied = false;
  let generatedNotice = false;

  const operationSymbols: Record<Operation, string> = {
    addition: '+',
    subtraction: '−',
    multiplication: '×',
    division: '÷'
  };

  $: counts = problemCounts(settings.weights);
  $: weightTotal = OPERATIONS.reduce((sum, operation) => sum + settings.weights[operation], 0);
  $: remainderQuestions = Math.round(
    counts.division * Math.min(100, Math.max(0, settings.remainderPercent)) / 100
  );
  $: generatedCounts = problemCounts(generated.settings.weights);
  $: generatedRemainderQuestions = generated.problems.filter(
    (problem) => typeof problem.remainder === 'number'
  ).length;
  $: generatedSections = OPERATIONS.map((operation) => ({
    operation,
    problems: generated.problems.filter((problem) => problem.operation === operation)
  })).filter((section) => section.problems.length > 0) as ProblemSection[];
  $: generated = buildWorksheet(settings, previewSeed, previewCreatedAt);

  onMount(() => {
    try {
      const stored = localStorage.getItem(HISTORY_KEY);
      history = stored ? JSON.parse(stored) : [];
    } catch {
      history = [];
    }
  });

  function applyPreset(preset: (typeof presets)[number]): void {
    settings = {
      ...settings,
      weights: { ...preset.weights }
    };
    selectedPreset = preset.id;
  }

  function markCustom(): void {
    selectedPreset = 'custom';
    settings = {
      ...settings,
      weights: { ...settings.weights }
    };
  }

  function setDifficulty(difficulty: Difficulty): void {
    settings = { ...settings, difficulty };
  }

  function saveHistory(worksheet: Worksheet): void {
    const entry: HistoryEntry = {
      code: worksheet.code,
      seed: worksheet.seed,
      settings: copySettings(worksheet.settings),
      createdAt: worksheet.createdAt
    };

    history = [entry, ...history.filter((item) => item.code !== entry.code)].slice(0, 8);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }

  function generateNew(): void {
    const next = buildWorksheet(settings);
    previewSeed = next.seed;
    previewCreatedAt = next.createdAt;
    generated = next;
    activeDocument = 'worksheet';
    generatedNotice = true;
    saveHistory(next);
    window.setTimeout(() => (generatedNotice = false), 1800);
  }

  function loadEntry(entry: HistoryEntry): void {
    settings = copySettings(entry.settings);
    previewSeed = entry.seed;
    previewCreatedAt = entry.createdAt;
    generated = worksheetFromHistory(entry);
    selectedPreset = 'custom';
    activeDocument = 'worksheet';
    lookupCode = entry.code;
    lookupMessage = 'Loaded ' + entry.code;
  }

  function findByCode(): void {
    const normalized = lookupCode.trim().toUpperCase();
    const match = history.find((entry) => entry.code.toUpperCase() === normalized);

    if (!match) {
      lookupMessage = 'That code is not in this browser’s recent worksheets.';
      return;
    }

    loadEntry(match);
  }

  async function copyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(generated.code);
      copied = true;
      window.setTimeout(() => (copied = false), 1400);
    } catch {
      lookupCode = generated.code;
      lookupMessage = 'Code placed in the lookup field.';
    }
  }

  function printCurrent(): void {
    window.print();
  }

  function dateLabel(iso: string): string {
    return new Intl.DateTimeFormat('en-PH', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    }).format(new Date(iso));
  }
</script>

<svelte:head>
  <title>Practice Press - Math Worksheet Generator</title>
  <meta
    name="description"
    content="Build 100-problem arithmetic worksheets and matching answer keys in seconds."
  />
</svelte:head>

<div class="app-shell">
  <header class="topbar">
    <a class="brand" href="/" aria-label="Practice Press home">
      <span class="brand-mark" aria-hidden="true">
        <i></i><i></i><i></i><i></i>
      </span>
      <span>
        <strong>Practice Press</strong>
        <small>Arithmetic worksheet studio</small>
      </span>
    </a>

  </header>

  <main class="workspace">
    <aside class="settings-panel" aria-label="Worksheet settings">
      <div class="panel-intro">
        <p class="eyebrow">Worksheet setup</p>
        <h1>Build a drill sheet.</h1>
        <p>Pick level, mix, order, and print style. Preview updates as you work.</p>
      </div>

      <section class="control-section">
        <div class="section-heading">
          <div>
            <h2>Difficulty</h2>
          </div>
          <span class="selection-label">{DIFFICULTY_RULES[settings.difficulty].name}</span>
        </div>

        <div class="difficulty-track" role="group" aria-label="Difficulty level">
          {#each [1, 2, 3, 4, 5] as level}
            <button
              type="button"
              class:active={settings.difficulty === level}
              aria-pressed={settings.difficulty === level}
              aria-label={'Difficulty ' + level + ': ' + DIFFICULTY_RULES[level as Difficulty].name}
              on:click={() => setDifficulty(level as Difficulty)}
            >
              <span>{level}</span>
            </button>
          {/each}
        </div>

        <div class="difficulty-copy">
          <strong>Level {settings.difficulty} · {DIFFICULTY_RULES[settings.difficulty].name}</strong>
          <p>{DIFFICULTY_RULES[settings.difficulty].description}</p>
        </div>
      </section>

      <section class="control-section">
        <div class="section-heading">
          <div>
            <h2>Question mix</h2>
          </div>
          <span class="selection-label">100 total</span>
        </div>

        <div class="preset-grid">
          {#each presets as preset}
            <button
              type="button"
              class="preset-card"
              class:active={selectedPreset === preset.id}
              aria-pressed={selectedPreset === preset.id}
              on:click={() => applyPreset(preset)}
            >
              <strong>{preset.label}</strong>
              <span>{preset.detail}</span>
            </button>
          {/each}
        </div>

        {#if selectedPreset === 'custom'}
          <p class="custom-notice">Custom mix · normalized automatically</p>
        {/if}
      </section>

      <section class="control-section compact-section">
        <div class="section-heading">
          <div>
            <h2>Worksheet order</h2>
          </div>
          <span class="selection-label">{settings.shuffle ? 'Mixed' : 'Sectioned'}</span>
        </div>

        <div class="layout-toggle" role="group" aria-label="Worksheet order">
          <button
            type="button"
            class:active={!settings.shuffle}
            aria-pressed={!settings.shuffle}
            on:click={() => (settings = { ...settings, shuffle: false })}
          >
            <strong>Sectioned</strong>
            <span>Best for 25 each</span>
          </button>
          <button
            type="button"
            class:active={settings.shuffle}
            aria-pressed={settings.shuffle}
            on:click={() => (settings = { ...settings, shuffle: true })}
          >
            <strong>Mixed</strong>
            <span>Random order</span>
          </button>
        </div>
      </section>

      <section class="control-section compact-section">
        <div class="section-heading">
          <div>
            <h2>Print style</h2>
          </div>
          <span class="selection-label">{settings.inkSaver ? 'Black and white' : 'Blue header'}</span>
        </div>

        <label class="toggle-row print-style-toggle">
          <span>
            <strong>Ink saver</strong>
            <small>Black-and-white PDF with no filled title bar or color accents.</small>
          </span>
          <input
            type="checkbox"
            checked={settings.inkSaver}
            on:change={(event) =>
              (settings = { ...settings, inkSaver: event.currentTarget.checked })}
          />
          <i aria-hidden="true"></i>
        </label>
      </section>

      <section class="control-section compact-section">
        <div class="section-heading">
          <div>
            <h2>Worksheet title</h2>
          </div>
        </div>

        <label class="field">
          <span>Printed heading</span>
          <input
            type="text"
            bind:value={settings.title}
            maxlength="60"
            placeholder="Arithmetic Practice"
          />
        </label>
      </section>

      <details class="advanced-panel">
        <summary>
          <span>
            <strong>Advanced settings</strong>
            <small>Mix ratios, remainders, regrouping, and order</small>
          </span>
          <span class="summary-action">Adjust</span>
        </summary>

        <div class="advanced-content">
          <div class="subsection-heading">
            <strong>Custom operation weights</strong>
            <span>{weightTotal || 0} parts</span>
          </div>

          <div class="weight-grid">
            {#each OPERATIONS as operation}
              <label class="weight-field">
                <span>{operationLabel(operation)}</span>
                <div>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    bind:value={settings.weights[operation]}
                    on:input={markCustom}
                  />
                  <small>parts</small>
                </div>
                <em>{counts[operation]} questions</em>
              </label>
            {/each}
          </div>
          <p class="helper">Weights can be any positive numbers; they are converted into exactly 100 questions.</p>

          <div class="divider"></div>

          <div class="subsection-heading">
            <strong>Division remainders</strong>
            <span>{remainderQuestions} of {counts.division}</span>
          </div>

          <label class="range-field" class:disabled={counts.division === 0}>
            <div>
              <span>Questions with remainders</span>
              <strong>{settings.remainderPercent}%</strong>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              bind:value={settings.remainderPercent}
              disabled={counts.division === 0}
            />
            <small>
              {settings.remainderPercent === 0
                ? 'Division always comes out evenly.'
                : 'The remaining division questions still divide evenly.'}
            </small>
          </label>

          <div class="divider"></div>

          <div class="toggle-stack">
            <label class="toggle-row">
              <span>
                <strong>Allow regrouping</strong>
                <small>Include carrying in addition and borrowing in subtraction.</small>
              </span>
              <input type="checkbox" bind:checked={settings.allowRegrouping} />
              <i aria-hidden="true"></i>
            </label>

            <label class="toggle-row">
              <span>
                <strong>Include zero</strong>
                <small>Allow zero as an addition, subtraction, or multiplication operand.</small>
              </span>
              <input type="checkbox" bind:checked={settings.includeZero} />
              <i aria-hidden="true"></i>
            </label>

            <label class="toggle-row">
              <span>
                <strong>Allow negative numbers</strong>
                <small>Use negative operands across addition, subtraction, multiplication, and exact division.</small>
              </span>
              <input type="checkbox" bind:checked={settings.allowNegative} />
              <i aria-hidden="true"></i>
            </label>

            <label class="toggle-row">
              <span>
                <strong>Avoid duplicate questions</strong>
                <small>Retry repeated facts where the selected range allows it.</small>
              </span>
              <input type="checkbox" bind:checked={settings.avoidDuplicates} />
              <i aria-hidden="true"></i>
            </label>
          </div>
        </div>
      </details>

      <button class="generate-button" type="button" on:click={generateNew}>
        <span>{generatedNotice ? 'Worksheet ready' : 'Generate new worksheet'}</span>
        <b aria-hidden="true">{generatedNotice ? '✓' : '↗'}</b>
      </button>

      <section class="code-lookup">
        <div class="section-heading simple">
          <div>
            <h2>Open a recent code</h2>
            <p>Codes are searchable on this browser.</p>
          </div>
        </div>

        <div class="lookup-row">
          <input
            type="text"
            bind:value={lookupCode}
            placeholder="W-XXXXX"
            aria-label="Worksheet code"
            on:keydown={(event) => event.key === 'Enter' && findByCode()}
          />
          <button type="button" on:click={findByCode}>Load</button>
        </div>

        {#if lookupMessage}
          <p class="lookup-message">{lookupMessage}</p>
        {/if}

        {#if history.length}
          <div class="history-list">
            {#each history.slice(0, 4) as entry}
              <button type="button" on:click={() => loadEntry(entry)}>
                <span>
                  <strong>{entry.code}</strong>
                  <small>Level {entry.settings.difficulty} · {dateLabel(entry.createdAt)}</small>
                </span>
                <b aria-hidden="true">›</b>
              </button>
            {/each}
          </div>
        {/if}
      </section>
    </aside>

    <section class="preview-panel" aria-label="Print preview">
      <div class="preview-toolbar">
        <div>
          <div class="document-tabs" role="tablist" aria-label="Preview document">
            <button
              type="button"
              role="tab"
              aria-selected={activeDocument === 'worksheet'}
              class:active={activeDocument === 'worksheet'}
              on:click={() => (activeDocument = 'worksheet')}
            >
              Worksheet
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeDocument === 'answers'}
              class:active={activeDocument === 'answers'}
              on:click={() => (activeDocument = 'answers')}
            >
              Answer key
            </button>
          </div>
        </div>

        <div class="toolbar-actions">
          <button class="quiet-button" type="button" on:click={copyCode}>
            {copied ? 'Code copied' : generated.code}
          </button>
          <button class="quiet-button" type="button" on:click={printCurrent}>Print</button>
          <button
            class="download-button"
            type="button"
            on:click={() =>
              activeDocument === 'worksheet'
                ? downloadWorksheetPdf(generated)
                : downloadAnswerKeyPdf(generated)}
          >
            Download {activeDocument === 'worksheet' ? 'worksheet' : 'answer key'} PDF
          </button>
        </div>
      </div>

      <div class="preview-stage">
        <article
          class="paper"
          class:answer-sheet={activeDocument === 'answers'}
          class:ink-saver={generated.settings.inkSaver}
          aria-label={activeDocument === 'worksheet' ? 'Worksheet preview' : 'Answer key preview'}
        >
          <header class="paper-header">
            <h2>
              {generated.settings.title}
              {#if activeDocument === 'answers'}<span>Answer Key</span>{/if}
            </h2>
          </header>

          <div class="paper-meta">
            {#if activeDocument === 'worksheet'}
              <span>Name <i></i></span>
              <span>Grade <i class="short"></i></span>
              <span>Date <i class="short"></i></span>
            {:else}
              <span>
                {generatedRemainderQuestions
                  ? generatedRemainderQuestions + ' division questions use remainders.'
                  : 'All division questions divide evenly.'}
              </span>
            {/if}
          </div>

          {#if generated.settings.shuffle}
            <div class="problem-grid mixed-grid">
              {#each generated.problems as problem}
                <div class="problem-card" data-operation={problem.operation}>
                  <span class="problem-number">{String(problem.id).padStart(2, '0')}</span>
                  {#if problem.operation === 'division'}
                    <strong class="division-problem">
                      {#if activeDocument === 'answers'}
                        <span class="answer-value quotient-box">{formatAnswer(problem)}</span>
                      {:else}
                        <span class="answer-line quotient-box"></span>
                      {/if}
                      <span class="division-row">
                        <span class="divisor">{problem.right}</span>
                        <span class="division-bracket" aria-hidden="true"></span>
                        <span class="dividend">{problem.left}</span>
                      </span>
                    </strong>
                  {:else}
                    <strong class="stacked-problem">
                      <span>{problem.left}</span>
                      <span><b>{operationSymbols[problem.operation]}</b>{problem.right}</span>
                    </strong>
                    {#if activeDocument === 'answers'}
                      <span class="answer-value">{formatAnswer(problem)}</span>
                    {:else}
                      <span class="answer-line"></span>
                    {/if}
                  {/if}
                </div>
              {/each}
            </div>
          {:else}
            <div class="sectioned-grid" class:single-section={generatedSections.length === 1}>
              {#each generatedSections as section}
                <section class="problem-section">
                  <h3>{operationLabel(section.operation)}:</h3>
                  <div class="section-problems">
                    {#each section.problems as problem}
                      <div class="problem-card" data-operation={problem.operation}>
                        <span class="problem-number">{String(problem.id).padStart(2, '0')}</span>
                        {#if problem.operation === 'division'}
                          <strong class="division-problem">
                            {#if activeDocument === 'answers'}
                              <span class="answer-value quotient-box">{formatAnswer(problem)}</span>
                            {:else}
                              <span class="answer-line quotient-box"></span>
                            {/if}
                            <span class="division-row">
                              <span class="divisor">{problem.right}</span>
                              <span class="division-bracket" aria-hidden="true"></span>
                              <span class="dividend">{problem.left}</span>
                            </span>
                          </strong>
                        {:else}
                          <strong class="stacked-problem">
                            <span>{problem.left}</span>
                            <span><b>{operationSymbols[problem.operation]}</b>{problem.right}</span>
                          </strong>
                          {#if activeDocument === 'answers'}
                            <span class="answer-value">{formatAnswer(problem)}</span>
                          {:else}
                            <span class="answer-line"></span>
                          {/if}
                        {/if}
                      </div>
                    {/each}
                  </div>
                </section>
              {/each}
            </div>
          {/if}

          <footer class="paper-footer">
            <span>
              {activeDocument === 'worksheet' ? '100-problem practice grid' : 'Answer key'}
              · {generated.code}
            </span>
            <span>Generated with Practice Press</span>
          </footer>
        </article>
      </div>

      <div class="preview-footer">
        <p>
          <strong>Exactly 100 questions.</strong>
          {generatedCounts.addition} add · {generatedCounts.subtraction} subtract ·
          {generatedCounts.multiplication} multiply · {generatedCounts.division} divide
        </p>
        <div>
          <button type="button" on:click={() => downloadWorksheetPdf(generated)}>Worksheet PDF</button>
          <button type="button" on:click={() => downloadAnswerKeyPdf(generated)}>Answer key PDF</button>
        </div>
      </div>
    </section>
  </main>
</div>
