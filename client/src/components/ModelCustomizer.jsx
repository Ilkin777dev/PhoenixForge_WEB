import { useEffect, useRef, useState } from 'react';

const MODEL_ID = '3faa310a3fa84749bc3a0986d4572eb0';

const MODEL_URL =
  'https://sketchfab.com/3d-models/' +
  'geissele-mk1-ar15-rifle-3d-' +
  MODEL_ID;

const SOLID_COLORS = [
  { name: 'Graphite', value: '#242521' },
  { name: 'Forge Gold', value: '#cead78' },
  { name: 'Olive', value: '#4b5039' },
  { name: 'Sand', value: '#aaa087' },
  { name: 'Copper', value: '#81523c' },
  { name: 'Ivory', value: '#ddd8c9' },
];

const PRESETS = [
  {
    id: 'woodland',
    name: 'Woodland Signal',
    colors: ['#646943', '#b3a078', '#282d24'],
  },
  {
    id: 'desert',
    name: 'Desert Trace',
    colors: ['#b7a17b', '#8b7350', '#423a2c'],
  },
  {
    id: 'urban',
    name: 'Urban Ash',
    colors: ['#777b77', '#b2b3a5', '#292e30'],
  },
];

const COLOR_LABELS = [
  {
    name: 'Rəng 1',
    description: 'Əsas fon',
  },
  {
    name: 'Rəng 2',
    description: 'Ləkələr və vurğular',
  },
  {
    name: 'Rəng 3',
    description: 'Diaqonal zolaqlar',
  },
];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function getColorChannel(material) {
  const channels = material.channels ?? {};

  const names = [
    'AlbedoPBR',
    'DiffusePBR',
    'DiffuseColor',
  ];

  return (
    names.find((name) => channels[name]?.enable === true) ||
    names.find((name) => channels[name]) ||
    null
  );
}

function createRandom(seed) {
  let state = seed >>> 0;

  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;

    return state / 4294967296;
  };
}

function createTexture(mode, solidColor, camoColors) {
  const canvas = document.createElement('canvas');

  canvas.width = 1024;
  canvas.height = 1024;

  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Canvas 2D əlçatan deyil.');
  }

  if (mode === 'solid') {
    context.fillStyle = solidColor;
    context.fillRect(0, 0, 1024, 1024);

    return canvas.toDataURL('image/png');
  }

  const [base, accent, stripe] = camoColors;

  // Одинаковое начальное значение сохраняет форму узора.
  // При смене палитры меняются цвета, а не расположение пятен.
  const random = createRandom(4381);

  context.fillStyle = base;
  context.fillRect(0, 0, 1024, 1024);

  // Пятна второго цвета.
  for (let index = 0; index < 55; index += 1) {
    const x = random() * 1024;
    const y = random() * 1024;
    const radius = 30 + random() * 105;

    context.fillStyle = accent;
    context.beginPath();

    for (let point = 0; point < 10; point += 1) {
      const angle = (point / 10) * Math.PI * 2;
      const distance = radius * (0.45 + random() * 0.7);

      const px = x + Math.cos(angle) * distance;
      const py = y + Math.sin(angle) * distance;

      if (point === 0) {
        context.moveTo(px, py);
      } else {
        context.lineTo(px, py);
      }
    }

    context.closePath();
    context.fill();
  }

  // Полосы третьего цвета.
  context.save();

  context.translate(512, 512);
  context.rotate(-Math.PI / 5);

  for (let x = -1200; x < 1200; x += 130) {
    const width = 22 + random() * 42;

    context.fillStyle = stripe;
    context.beginPath();

    context.moveTo(x, -1300);

    for (let y = -1300; y <= 1300; y += 65) {
      context.lineTo(x + random() * 30, y);
    }

    for (let y = 1300; y >= -1300; y -= 65) {
      context.lineTo(x + width + random() * 25, y);
    }

    context.closePath();
    context.fill();

    // Тонкие линии второго цвета.
    context.strokeStyle = accent;
    context.lineWidth = 3 + random() * 5;

    context.beginPath();
    context.moveTo(x + width + 16, -1300);

    for (let y = -1300; y <= 1300; y += 90) {
      context.lineTo(
        x + width + 14 + random() * 20,
        y,
      );
    }

    context.stroke();
  }

  context.restore();

  // Небольшие потёртости из тех же трёх цветов.
  // Прозрачность не используется: текстура состоит
  // именно из трёх выбранных цветов.
  for (let index = 0; index < 6500; index += 1) {
    context.fillStyle = camoColors[index % 3];

    context.fillRect(
      random() * 1024,
      random() * 1024,
      1 + random() * 3,
      1 + random() * 2,
    );
  }

  return canvas.toDataURL('image/png');
}

function ModelCustomizer() {
  const containerRef = useRef(null);
  const apiRef = useRef(null);

  const originalsRef = useRef([]);
  const busyRef = useRef(false);

  // Один текущий UID текстуры на материал.
  // При следующем изменении обновляем текстуру,
  // вместо бесконечного добавления новых.
  const materialTexturesRef = useRef(new Map());

  const [status, setStatus] = useState('loading');
  const [materials, setMaterials] = useState([]);

  const [scope, setScope] = useState('all');

  const [selectedMaterialId, setSelectedMaterialId] =
    useState('');

  const [mode, setMode] = useState('camo');
  const [solidColor, setSolidColor] = useState('#cead78');

  const [camoColors, setCamoColors] = useState([
    ...PRESETS[0].colors,
  ]);

  const [presetId, setPresetId] = useState('woodland');

  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const [message, setMessage] = useState(
    '3D model yüklənir...',
  );

  useEffect(() => {
    let disposed = false;
    let initialized = false;
    let pollTimer;
    let timeoutTimer;

    apiRef.current = null;
    originalsRef.current = [];
    busyRef.current = false;

    materialTexturesRef.current.clear();

    const iframe = document.createElement('iframe');

    iframe.title = 'PHOENIX FORGE interaktiv 3D model';
    iframe.className = 'model-frame';

    iframe.allow =
      'autoplay; fullscreen; xr-spatial-tracking';

    iframe.allowFullscreen = true;

    containerRef.current.replaceChildren(iframe);

    function fail(text) {
      if (disposed) {
        return;
      }

      window.clearInterval(pollTimer);
      window.clearTimeout(timeoutTimer);

      setStatus('error');
      setMessage(text);
    }

    function initialize() {
      if (
        disposed ||
        initialized ||
        typeof window.Sketchfab !== 'function'
      ) {
        return;
      }

      initialized = true;

      window.clearInterval(pollTimer);

      try {
        const client = new window.Sketchfab(iframe);

        client.init(MODEL_ID, {
          autostart: 1,
          preload: 1,
          ui_infos: 0,
          ui_stop: 0,

          success(api) {
            if (disposed) {
              return;
            }

            apiRef.current = api;

            api.addEventListener('viewerready', () => {
              if (disposed) {
                return;
              }

              api.getMaterialList((error, list) => {
                if (disposed) {
                  return;
                }

                if (
                  error ||
                  !Array.isArray(list) ||
                  list.length === 0
                ) {
                  fail('Material siyahısı alınmadı.');
                  return;
                }

                originalsRef.current = clone(list);

                const editable = list
                  .map((material, index) => ({
                    id: String(index),
                    name:
                      material.name ||
                      `Material ${index + 1}`,
                    channel: getColorChannel(material),
                  }))
                  .filter((material) => material.channel);

                window.clearTimeout(timeoutTimer);

                if (editable.length === 0) {
                  setStatus('unsupported');

                  setMessage(
                    'Uyğun rəng materialı tapılmadı.',
                  );

                  return;
                }

                setMaterials(editable);
                setSelectedMaterialId(editable[0].id);

                setStatus('ready');

                setMessage(
                  'Üç rəng seç və kamuflyajı tətbiq et.',
                );
              });
            });

            api.start();
          },

          error() {
            fail(
              'Model açılmadı. Sketchfab bağlantısını yoxla.',
            );
          },
        });
      } catch (error) {
        console.error('Sketchfab initialization:', error);

        fail('3D görüntüləyici başladılmadı.');
      }
    }

    pollTimer = window.setInterval(initialize, 150);

    timeoutTimer = window.setTimeout(() => {
      fail('Yükləmə vaxtı bitdi. Yenidən yoxla.');
    }, 60000);

    initialize();

    return () => {
      disposed = true;

      window.clearInterval(pollTimer);
      window.clearTimeout(timeoutTimer);

      apiRef.current = null;
      busyRef.current = false;

      iframe.remove();
    };
  }, [attempt]);

  function beginOperation() {
    if (
      status !== 'ready' ||
      !apiRef.current ||
      busyRef.current
    ) {
      return null;
    }

    busyRef.current = true;
    setBusy(true);

    return apiRef.current;
  }

  function finishOperation(api, text) {
    if (apiRef.current !== api) {
      return;
    }

    busyRef.current = false;

    setBusy(false);
    setMessage(text);
  }

  function getTargets() {
    if (scope === 'all') {
      return materials.map((material) =>
        Number(material.id),
      );
    }

    return selectedMaterialId === ''
      ? []
      : [Number(selectedMaterialId)];
  }

  function applyDesign(
    nextMode = mode,
    nextSolidColor = solidColor,
    nextCamoColors = camoColors,
  ) {
    const targets = getTargets();

    if (targets.length === 0) {
      return;
    }

    const api = beginOperation();

    if (!api) {
      return;
    }

    setMessage('Dizayn tətbiq edilir...');

    let textureUrl;

    try {
      textureUrl = createTexture(
        nextMode,
        nextSolidColor,
        nextCamoColors,
      );
    } catch (error) {
      console.error('Create texture:', error);

      finishOperation(
        api,
        'Tekstura hazırlanarkən xəta baş verdi.',
      );

      return;
    }

    function applyNext(position) {
      if (apiRef.current !== api) {
        return;
      }

      if (position >= targets.length) {
        finishOperation(
          api,
          `${targets.length} materiala dizayn tətbiq edildi.`,
        );

        return;
      }

      const materialIndex = targets[position];

      const material = clone(
        originalsRef.current[materialIndex],
      );

      const channelName = getColorChannel(material);

      if (!channelName) {
        applyNext(position + 1);
        return;
      }

      function assignTexture(error, textureUid) {
        if (apiRef.current !== api) {
          return;
        }

        if (error || !textureUid) {
          console.error('Sketchfab texture:', error);

          finishOperation(
            api,
            'Tekstura tətbiq edilmədi. Yenidən yoxla.',
          );

          return;
        }

        materialTexturesRef.current.set(
          materialIndex,
          textureUid,
        );

        const channel = material.channels[channelName];

        const textureSettings = channel.texture
          ? clone(channel.texture)
          : {};

        channel.enable = true;
        channel.factor = 1;
        channel.color = [1, 1, 1];

        channel.texture = {
          ...textureSettings,
          uid: textureUid,
        };

        try {
          api.setMaterial(material, () => {
            applyNext(position + 1);
          });
        } catch (setMaterialError) {
          console.error(
            'Sketchfab setMaterial:',
            setMaterialError,
          );

          finishOperation(
            api,
            'Material dəyişdirilmədi. Yenidən yoxla.',
          );
        }
      }

      const existingTexture =
        materialTexturesRef.current.get(materialIndex);

      try {
        if (existingTexture) {
          api.updateTexture(
            textureUrl,
            existingTexture,
            assignTexture,
          );
        } else {
          api.addTexture(textureUrl, assignTexture);
        }
      } catch (error) {
        console.error('Sketchfab texture request:', error);

        finishOperation(
          api,
          'Tekstura sorğusunda xəta baş verdi.',
        );
      }
    }

    applyNext(0);
  }

  function updateCamoColor(index, value) {
    setCamoColors((previous) =>
      previous.map((current, currentIndex) =>
        currentIndex === index ? value : current,
      ),
    );

    setPresetId('custom');

    setMessage(
      'Palitra dəyişdirildi. Modeli yeniləmək üçün tətbiq et.',
    );
  }

  function choosePreset(preset) {
    setMode('camo');
    setPresetId(preset.id);

    setCamoColors([...preset.colors]);

    applyDesign('camo', solidColor, preset.colors);
  }

  function chooseSolidColor(value) {
    setMode('solid');
    setSolidColor(value);

    applyDesign('solid', value, camoColors);
  }

  function restoreAll() {
    const api = beginOperation();

    if (!api) {
      return;
    }

    const targets = materials.map((material) =>
      Number(material.id),
    );

    setMessage('Orijinal görünüş bərpa edilir...');

    function restoreNext(position) {
      if (apiRef.current !== api) {
        return;
      }

      if (position >= targets.length) {
        finishOperation(
          api,
          'Orijinal görünüş bərpa edildi.',
        );

        return;
      }

      const material = clone(
        originalsRef.current[targets[position]],
      );

      try {
        api.setMaterial(material, () => {
          restoreNext(position + 1);
        });
      } catch (error) {
        console.error('Restore material:', error);

        finishOperation(
          api,
          'Material bərpa edilərkən xəta baş verdi.',
        );
      }
    }

    restoreNext(0);
  }

  function retryLoading() {
    apiRef.current = null;
    busyRef.current = false;

    setBusy(false);
    setStatus('loading');

    setMaterials([]);
    setSelectedMaterialId('');

    setMessage('Model yenidən yüklənir...');

    setAttempt((previous) => previous + 1);
  }

  const statusText = {
    loading: 'Yüklənir...',
    ready: '3D hazırdır',
    error: 'Bağlantı xətası',
    unsupported: 'Yalnız baxış',
  }[status];

  return (
    <section className="customizer" id="studio">
      <div className="model-viewer">
        <div className="viewer-toolbar">
          <span>01 / GEISSELE MK1</span>

          <span
            className={`viewer-status viewer-status--${status}`}
            role="status"
          >
            {busy ? 'Tətbiq edilir...' : statusText}
          </span>
        </div>

        <div
          ref={containerRef}
          className="model-embed"
        />

        {status === 'error' && (
          <div className="viewer-error" role="alert">
            <p>{message}</p>

            <button
              type="button"
              className="button button--gold"
              onClick={retryLoading}
            >
              Yenidən yoxla
            </button>

            <a
              href={MODEL_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Modeli Sketchfab-da aç ↗
            </a>
          </div>
        )}

        <div className="viewer-footer">
          <span>
            Siçanla fırlat · Təkərlə yaxınlaşdır
          </span>

          <a
            href={MODEL_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Modelin mənbəyi ↗
          </a>
        </div>
      </div>

      <aside className="customizer-panel">
        <div className="panel-heading">
          <span>DESIGN WORKBENCH</span>
          <span>PHNX / 03</span>
        </div>

        <fieldset
          disabled={status !== 'ready' || busy}
          aria-busy={busy}
        >
          <label className="field-label" htmlFor="scope">
            <span>01</span>
            Tətbiq sahəsi
          </label>

          <select
            id="scope"
            value={scope}
            onChange={(event) => {
              setScope(event.target.value);
            }}
          >
            <option value="all">
              Bütün model
            </option>

            <option value="selected">
              Seçilmiş material
            </option>
          </select>

          {scope === 'selected' && (
            <>
              <label
                className="field-label"
                htmlFor="material"
              >
                Material
              </label>

              <select
                id="material"
                value={selectedMaterialId}
                onChange={(event) => {
                  setSelectedMaterialId(
                    event.target.value,
                  );
                }}
              >
                {materials.map((material) => (
                  <option
                    key={material.id}
                    value={material.id}
                  >
                    {material.name}
                  </option>
                ))}
              </select>
            </>
          )}

          <label
            className="field-label"
            htmlFor="design-mode"
          >
            <span>02</span>
            Dizayn növü
          </label>

          <select
            id="design-mode"
            value={mode}
            onChange={(event) => {
              setMode(event.target.value);
            }}
          >
            <option value="camo">
              Üçrəngli kamuflyaj
            </option>

            <option value="solid">
              Vahid rəng
            </option>
          </select>

          {mode === 'camo' ? (
            <>
              <p className="field-label">
                <span>03</span>
                Kamuflyaj palitrası
              </p>

              <p className="field-help">
                Rəng blokuna bas və açılan palitradan
                istədiyin rəngi seç.
              </p>

              <div
                style={{
                  display: 'grid',
                  gap: '10px',
                  marginTop: '16px',
                }}
              >
                {COLOR_LABELS.map((item, index) => (
                  <label
                    key={item.name}
                    htmlFor={`camo-color-${index}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      padding: '12px',
                      border: '1px solid #514633',
                      background: '#10100e',
                      cursor: 'pointer',
                    }}
                  >
                    <span
                      style={{
                        position: 'relative',
                        display: 'block',
                        width: '48px',
                        height: '48px',
                        flexShrink: 0,
                        border: '1px solid #81735c',
                        backgroundColor: camoColors[index],
                      }}
                    >
                      <input
                        id={`camo-color-${index}`}
                        type="color"
                        value={camoColors[index]}
                        aria-label={item.name}
                        onChange={(event) => {
                          updateCamoColor(
                            index,
                            event.target.value,
                          );
                        }}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          opacity: 0,
                          cursor: 'pointer',
                        }}
                      />
                    </span>

                    <span
                      style={{
                        display: 'block',
                        flex: 1,
                      }}
                    >
                      <span
                        style={{
                          display: 'block',
                          color: '#efe9df',
                          fontSize: '12px',
                        }}
                      >
                        {item.name}
                      </span>

                      <span
                        style={{
                          display: 'block',
                          marginTop: '5px',
                          color: '#a49c8f',
                          fontSize: '10px',
                        }}
                      >
                        {item.description}
                      </span>
                    </span>

                    <span
                      style={{
                        color: '#cead78',
                        fontSize: '10px',
                      }}
                    >
                      {camoColors[index].toUpperCase()}
                    </span>
                  </label>
                ))}
              </div>

              <p className="field-label">
                Hazır palitralar
              </p>

              <div
                style={{
                  display: 'grid',
                  gap: '8px',
                }}
              >
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={presetId === preset.id}
                    onClick={() => choosePreset(preset)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      width: '100%',
                      padding: '12px',
                      border:
                        presetId === preset.id
                          ? '1px solid #cead78'
                          : '1px solid #393126',
                      background: '#10100e',
                      color: '#efe9df',
                      textAlign: 'left',
                      fontSize: '11px',
                    }}
                  >
                    <span>{preset.name}</span>

                    <span
                      aria-hidden="true"
                      style={{
                        display: 'flex',
                        gap: '4px',
                      }}
                    >
                      {preset.colors.map(
                        (presetColor, index) => (
                          <span
                            key={`${preset.id}-${index}`}
                            style={{
                              display: 'block',
                              width: '18px',
                              height: '18px',
                              backgroundColor:
                                presetColor,
                              border:
                                '1px solid #81735c',
                            }}
                          />
                        ),
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <label
                className="field-label"
                htmlFor="solid-color"
              >
                <span>03</span>
                Rəngi seç
              </label>

              <div className="color-presets">
                {SOLID_COLORS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className={
                      solidColor === preset.value
                        ? 'color-swatch color-swatch--active'
                        : 'color-swatch'
                    }
                    style={{
                      backgroundColor: preset.value,
                    }}
                    title={preset.name}
                    aria-label={preset.name}
                    aria-pressed={
                      solidColor === preset.value
                    }
                    onClick={() => {
                      chooseSolidColor(preset.value);
                    }}
                  />
                ))}
              </div>

              <div className="color-picker-row">
                <label htmlFor="solid-color">
                  Öz rəngin
                </label>

                <div className="color-picker-value">
                  <span>
                    {solidColor.toUpperCase()}
                  </span>

                  <input
                    id="solid-color"
                    type="color"
                    value={solidColor}
                    onChange={(event) => {
                      setSolidColor(event.target.value);
                    }}
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="button"
            className="button button--gold"
            onClick={() => applyDesign()}
          >
            {busy
              ? 'Tətbiq edilir...'
              : mode === 'camo'
                ? 'Kamuflyajı tətbiq et ↗'
                : 'Rəngi tətbiq et ↗'}
          </button>

          <button
            type="button"
            className="button button--outline"
            onClick={restoreAll}
          >
            Orijinal görünüşü bərpa et
          </button>
        </fieldset>

        <p className="panel-message" role="status">
          {message}
        </p>

        <div className="prototype-note">
          KONSTRUKTOR / MƏRHƏLƏ 03

          <p>
            Üç rəng müstəqil seçilir. Naxışın detallarda
            ölçüsü və istiqaməti modelin UV xəritəsindən
            asılıdır. Dəyişikliklər səhifə yeniləndikdə
            sıfırlanır.
          </p>
        </div>
      </aside>
    </section>
  );
}

export default ModelCustomizer;