import React, { useState, useCallback, useRef, useEffect } from 'react';
import './nuvo.css';
import Scanner from './Scanner';

const Sun = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

const Moon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);

const Barcode = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M3 5v14M7 5v14M11 5v14M15 5v9M19 5v14M15 18v1M21 5v14" />
  </svg>
);

export default function Nuvo() {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('nuvo-theme') === 'clair' ? 'clair' : 'base'; } catch (e) { return 'base'; }
  });
  const clair = theme === 'clair';
  const [scanOpen, setScanOpen] = useState(false);
  const [scanMsg, setScanMsg] = useState('');
  const abortRef = useRef(null);
  const debounceRef = useRef(null);

  const localDB = [
    { id: 'l1', name: 'Pomme', cat: 'Fruit', kcal: 52, prot: 0.3, gluc: 14, lip: 0.2, sel: 0 },
    { id: 'l2', name: 'Banane', cat: 'Fruit', kcal: 89, prot: 1.1, gluc: 23, lip: 0.3, sel: 0 },
    { id: 'l3', name: 'Orange', cat: 'Fruit', kcal: 47, prot: 0.9, gluc: 12, lip: 0.1, sel: 0 },
    { id: 'l4', name: 'Brocoli', cat: 'Légume', kcal: 34, prot: 2.8, gluc: 7, lip: 0.4, sel: 0.03 },
    { id: 'l5', name: 'Épinard', cat: 'Légume', kcal: 23, prot: 2.9, gluc: 3.6, lip: 0.4, sel: 0.08 },
    { id: 'l6', name: 'Carotte', cat: 'Légume', kcal: 41, prot: 0.9, gluc: 10, lip: 0.2, sel: 0.07 },
    { id: 'l7', name: 'Lait', cat: 'Dairy', kcal: 42, prot: 3.4, gluc: 5, lip: 1, sel: 0.04 },
    { id: 'l8', name: 'Fromage', cat: 'Dairy', kcal: 402, prot: 25, gluc: 1.3, lip: 33, sel: 1.8 },
    { id: 'l9', name: 'Œuf', cat: 'Protein', kcal: 155, prot: 13, gluc: 1.1, lip: 11, sel: 0.3 },
    { id: 'l10', name: 'Poulet', cat: 'Protein', kcal: 165, prot: 31, gluc: 0, lip: 3.6, sel: 0.1 },
    { id: 'l11', name: 'Poisson', cat: 'Protein', kcal: 206, prot: 22, gluc: 0, lip: 12, sel: 0.1 },
    { id: 'l12', name: 'Amande', cat: 'Nuts', kcal: 579, prot: 21, gluc: 22, lip: 50, sel: 0 },
    { id: 'l13', name: 'Noix', cat: 'Nuts', kcal: 654, prot: 15, gluc: 14, lip: 65, sel: 0 },
    { id: 'l14', name: 'Avocat', cat: 'Fruit', kcal: 160, prot: 2, gluc: 9, lip: 15, sel: 0.01 },
    { id: 'l15', name: 'Riz', cat: 'Grain', kcal: 130, prot: 2.7, gluc: 28, lip: 0.3, sel: 0 },
  ];

  const handleSearch = useCallback((q) => {
    setSearch(q);

    if (abortRef.current) abortRef.current.abort();
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!q.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    debounceRef.current = setTimeout(async () => {
      const lower = q.toLowerCase();

      const local = localDB.filter(f =>
        f.name.toLowerCase().includes(lower) ||
        f.cat.toLowerCase().includes(lower)
      );

      const controller = new AbortController();
      abortRef.current = controller;

      let apiResults = [];
      try {
        const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=15&fields=code,product_name,nutriments`;
        const res = await fetch(url, { signal: controller.signal });
        const data = await res.json();

        apiResults = (data.products || [])
          .filter(p => p.product_name && p.nutriments)
          .map(p => {
            const n = p.nutriments;
            return {
              id: `off-${p.code}`,
              name: p.product_name,
              cat: 'OpenFoodFacts',
              kcal: Math.round(n['energy-kcal_100g'] || 0),
              prot: +(n.proteins_100g || 0).toFixed(1),
              gluc: +(n.carbohydrates_100g || 0).toFixed(1),
              lip: +(n.fat_100g || 0).toFixed(1),
              sel: +(n.salt_100g || 0).toFixed(2),
            };
          });
      } catch (e) {
        if (e.name !== 'AbortError') {
          console.error('OFF fetch error:', e);
        }
      }

      const localNames = new Set(local.map(f => f.name.toLowerCase()));
      const deduped = apiResults.filter(a => !localNames.has(a.name.toLowerCase()));

      setResults([...local, ...deduped].slice(0, 20));
      setLoading(false);
    }, 300);
  }, []);

  useEffect(() => {
    try { localStorage.setItem('nuvo-theme', theme); } catch (e) { /* stockage indisponible */ }
  }, [theme]);

  useEffect(() => {
    if (!scanMsg) return undefined;
    const t = setTimeout(() => setScanMsg(''), 6000);
    return () => clearTimeout(t);
  }, [scanMsg]);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const add = (food) => {
    if (!selected.find(s => s.id === food.id)) {
      setSelected([...selected, food]);
    }
  };

  const remove = (id) => {
    setSelected(selected.filter(s => s.id !== id));
  };

  const totals = selected.reduce((a, f) => ({
    kcal: a.kcal + f.kcal,
    prot: a.prot + f.prot,
    gluc: a.gluc + f.gluc,
    lip: a.lip + f.lip,
    sel: a.sel + f.sel,
  }), { kcal: 0, prot: 0, gluc: 0, lip: 0, sel: 0 });

  const handleCode = async (code) => {
    setScanOpen(false);
    setScanMsg('Recherche du produit…');
    try {
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=code,product_name,nutriments`);
      const data = await res.json();
      const p = data.product;
      if (data.status !== 1 || !p || !p.product_name || !p.nutriments) {
        setScanMsg(`Produit introuvable : ${code}`);
        return;
      }
      const n = p.nutriments;
      const food = {
        id: `off-${p.code || code}`,
        name: p.product_name,
        cat: 'OpenFoodFacts',
        kcal: Math.round(n['energy-kcal_100g'] || 0),
        prot: +(n.proteins_100g || 0).toFixed(1),
        gluc: +(n.carbohydrates_100g || 0).toFixed(1),
        lip: +(n.fat_100g || 0).toFixed(1),
        sel: +(n.salt_100g || 0).toFixed(2),
      };
      setSelected(prev => (prev.find(x => x.id === food.id) ? prev : [...prev, food]));
      setScanMsg(`Ajouté : ${food.name}`);
    } catch (e) {
      setScanMsg('Recherche impossible. Vérifie la connexion.');
    }
  };

  return (
    <div className="nv" data-theme={clair ? 'clair' : undefined}>
      <header className="nv-top">
        <div className="nv-wrap">
          <div className="nv-mark">Nuvo<em>V8</em></div>
          <button
            className="nv-sw"
            onClick={() => setTheme(clair ? 'base' : 'clair')}
            aria-pressed={clair}
            aria-label={clair ? 'Passer en mode sombre' : 'Passer en mode clair'}
          >
            {clair ? <Moon /> : <Sun />}
          </button>
        </div>
      </header>

      <main className="nv-main">
        <div className="nv-wrap">
          <h1 className="nv-h1">Suivi nutritionnel</h1>
          <p className="nv-sub">Base locale + OpenFoodFacts</p>

          <div className="nv-search">
            <input
              className="nv-input"
              type="text"
              placeholder="Rechercher un aliment…"
              aria-label="Rechercher un aliment"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
            />
            <button className="nv-btn nv-btn--scan" onClick={() => setScanOpen(true)}>
              <Barcode />
              <span>Scanner</span>
            </button>
          </div>

          {loading && <p className="nv-status" aria-live="polite">Recherche…</p>}
          {scanMsg && <p className="nv-status" aria-live="polite">{scanMsg}</p>}

          {results.length > 0 && (
            <section className="nv-card">
              <div className="nv-card-h">
                <span>Résultats</span>
                <span>{results.length}</span>
              </div>
              {results.map(f => (
                <div className="nv-row" key={f.id}>
                  <div className="nv-info">
                    <strong className="nv-name">{f.name}</strong>
                    <div className="nv-meta">
                      <span className={f.cat === 'OpenFoodFacts' ? 'nv-tag' : undefined}>{f.cat}</span>
                    </div>
                  </div>
                  <button className="nv-btn" onClick={() => add(f)}>Ajouter</button>
                </div>
              ))}
            </section>
          )}

          <section className="nv-card">
            <div className="nv-card-h">
              <span>Sélection</span>
              <span>{selected.length}</span>
            </div>
            {selected.length === 0 ? (
              <p className="nv-empty">Aucun aliment ajouté.</p>
            ) : (
              selected.map(f => (
                <div className="nv-row" key={f.id}>
                  <div className="nv-info">
                    <strong className="nv-name">{f.name}</strong>
                    <div className="nv-meta">{f.kcal} kcal · P {f.prot} g · G {f.gluc} g · L {f.lip} g · Sel {f.sel} g</div>
                  </div>
                  <button className="nv-btn nv-btn--ghost" onClick={() => remove(f.id)} aria-label={`Retirer ${f.name}`}>×</button>
                </div>
              ))
            )}
          </section>

          {selected.length > 0 && (
            <section className="nv-card">
              <div className="nv-card-h">
                <span>Totaux</span>
                <span>somme pour 100 g</span>
              </div>
              <div className="nv-tot"><span className="nv-tot-l">Énergie (kcal)</span><span className="nv-tot-v">{totals.kcal}</span></div>
              <div className="nv-tot"><span className="nv-tot-l">Protéines (g)</span><span className="nv-tot-v">{totals.prot.toFixed(1)}</span></div>
              <div className="nv-tot"><span className="nv-tot-l">Glucides (g)</span><span className="nv-tot-v">{totals.gluc.toFixed(1)}</span></div>
              <div className="nv-tot"><span className="nv-tot-l">Lipides (g)</span><span className="nv-tot-v">{totals.lip.toFixed(1)}</span></div>
              <div className="nv-tot"><span className="nv-tot-l">Sel (g)</span><span className="nv-tot-v">{totals.sel.toFixed(2)}</span></div>
            </section>
          )}
        </div>
      </main>

      {scanOpen && <Scanner onCode={handleCode} onClose={() => setScanOpen(false)} />}
    </div>
  );
}
