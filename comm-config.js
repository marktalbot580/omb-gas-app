/* Boiler commissioning checklist – form definition, validation and helpers.
   Records what the installer did when a new boiler was fitted and commissioned: the same facts as the industry
   commissioning checklist that manufacturers ask for with the warranty (compliance, Boiler Plus, water quality,
   operating readings, condensate, combustion readings, customer handover).
   Our own layout and wording. Shared by app.js and pdf-comm.js. */
'use strict';
const COM = (() => {
  const STEPS = ['Customer', 'Boiler & system', 'Water quality', 'Readings', 'Checks & handover', 'Sign off', 'Review'];
  const KIND = ['Combination', 'System', 'Regular'];
  const YN = ['Yes', 'No'];
  const PFN = ['Pre-existing', 'Fitted', 'Not required'];
  const UNIT = ['m³/hr', 'ft³/hr'];
  const TERM = ['Internal', 'External'];
  const DISP = ['Gravity', 'Pumped'];
  const FLUE = ['Yes', 'Not possible'];
  /* tick all that apply (stored as 'Yes' or '') */
  const PLUS = [
    ['bpWeather', 'Weather compensation'], ['bpLoad', 'Load compensation'],
    ['bpSmart', 'Smart thermostat with automation and optimisation'], ['bpFlueHr', 'Flue gas heat recovery'],
    ['bpCyl', 'Cylinder thermostat and programmer / timer', 'stored'], ['bpHw', 'Combination boiler: time and temperature control to hot water (England)', 'combi']
  ];
  const PARTS = [['zone', 'Zone valves'], ['trv', 'Thermostatic radiator valves'], ['bypass', 'Automatic bypass to system'], ['ufh', 'Underfloor heating']];

  /* common system cleaners and inhibitors by brand (anything else is typed under Other and remembered) */
  const WATER = {
    Fernox: { cleaner: ['Cleaner F3', 'Express Cleaner F5', 'Restorer'], inhib: ['Protector F1', 'Protector F1 Express', 'Alphi-11'] },
    Sentinel: { cleaner: ['X300 Cleaner', 'X400 Restorer', 'X800 Jetflush'], inhib: ['X100 Inhibitor'] },
    Adey: { cleaner: ['MC3+ Cleaner', 'MC3+ Rapide'], inhib: ['MC1+ Protector', 'MC1+ Rapide'] }
  };
  const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

  function blank() {
    return {
      make: '', makeOther: '', model: '', serial: '', gc: '', kind: '',
      regsOk: '', regsNo: '', interlock: '',
      bpWeather: '', bpLoad: '', bpSmart: '', bpFlueHr: '', bpCyl: '', bpHw: '',
      zone: 'Not required', trv: 'Not required', bypass: 'Not required', ufh: 'Not required',
      flushed: '', cleanerBrand: '', cleanerProduct: '', inhibBrand: '', inhibProduct: '', filter: '',
      chRate: '', chUnit: 'm³/hr', chFactory: '', chMax: '', chPress: '', chFlow: '', chReturn: '', balanced: '',
      hardWater: '', scale: '', scaleType: '', waterMeter: '', dhwVessel: '', prv: '',
      dhwRate: '', dhwUnit: 'm³/hr', dhwPress: '', coldTemp: '', outletsOk: '', hotTemp: '',
      condOk: '', condTerm: '', condMethod: '',
      maxCo: '', maxCo2: '', minCo: '', minCo2: '', flueCheck: '',
      demoDone: '', litLeft: '', regAdvised: ''
    };
  }

  const makeText = r => (r.make === 'Other' ? r.makeOther : r.make);
  const isCombi = r => r.kind === 'Combination';
  /* Boiler Plus options that make sense for this boiler type (all of them until the type is chosen) */
  const plusFor = r => PLUS.filter(([, , w]) => !w || !r.kind || (w === 'combi' ? r.kind === 'Combination' : r.kind !== 'Combination'));
  /* CO/CO2 ratio: CO in ppm over CO2 as a fraction (1% = 10,000 ppm) */
  const ratio = (co, co2) => { const c = num(co), d = num(co2); return c !== null && d !== null && d > 0 ? c / (d * 10000) : null; };
  const ratioText = (co, co2) => { const x = ratio(co, co2); return x === null ? '' : x.toFixed(4); };
  /* combustion limits. Default: the CO and combustion ratio check flowchart printed in the manuals (CO under 350 ppm
     and CO/CO2 under 0.004, at maximum and minimum rate). Where a manual gives its own tighter figures for a model,
     they are listed here with the manual they came from. Only figures read from the manuals, nothing guessed. */
  const LIMITS = [
    { make: /vaillant/i, model: /eco\s*fit\s*sustain/i, name: 'Vaillant ecoFIT sustain', coMax: 250, coMin: 350, ratio: 0.0031,
      src: 'Vaillant ecoFIT sustain installation and maintenance instructions 0020230529_06' },
    { make: /worcester/i, model: /8000\s*life/i, name: 'Worcester Greenstar 8000 Life', coMax: 250, coMin: 75, ratio: 0.004,
      src: 'Greenstar 8000 Life instructions 6720883865 (2019/02), table 26 (natural gas)' }
  ];
  const DEF_LIMITS = { name: '', coMax: 350, coMin: 350, ratio: 0.004, src: '' };
  const limitsFor = r => LIMITS.find(l => l.make.test(makeText(r) || '') && l.model.test(r.model || '')) || DEF_LIMITS;
  const limitsText = r => {
    const l = limitsFor(r); if (!l.name) return '';
    return 'Limits in the ' + l.name + ' manual: CO ' + l.coMax + ' ppm or less at maximum rate' + (l.coMin !== l.coMax ? ' (' + l.coMin + ' ppm at minimum rate)' : '') + ', CO/CO₂ ratio ' + l.ratio + ' or less. Source: ' + l.src + '.';
  };

  function validate(rec) {
    const out = [];
    const need = (step, path, label) => { if (!String(getP(rec, path) ?? '').trim()) out.push({ step, path, label }); };
    const numeric = (step, path, label) => {
      const v = String(getP(rec, path) ?? '').trim();
      if (!v) out.push({ step, path, label }); else if (num(v) === null) out.push({ step, path, label: label + ' (enter a number)' });
    };
    need(0, 'customer.name', 'Customer name'); need(0, 'jobAddress', 'Job address');
    need(1, 'make', 'Boiler make'); if (rec.make === 'Other') need(1, 'makeOther', 'Boiler make (other)');
    need(1, 'model', 'Boiler model'); need(1, 'serial', 'Boiler serial number'); need(1, 'kind', 'Boiler type');
    need(1, 'regsOk', 'Complies with Building Regulations'); need(1, 'interlock', 'Time, temperature control and boiler interlock');
    PARTS.forEach(([k, l]) => need(1, k, l));
    need(2, 'flushed', 'System flushed, cleaned and inhibited');
    if (rec.flushed === 'Yes') { need(2, 'cleanerBrand', 'System cleaner brand'); need(2, 'cleanerProduct', 'System cleaner product'); need(2, 'inhibBrand', 'Inhibitor brand'); need(2, 'inhibProduct', 'Inhibitor product'); }
    need(2, 'filter', 'Primary water system filter');
    numeric(3, 'chRate', isCombi(rec) ? 'Gas rate (m³/hr or ft³/hr)' : 'Gas rate, central heating'); need(3, 'chFactory', 'Central heating output left at factory settings');
    if (rec.chFactory === 'No') numeric(3, 'chMax', 'Maximum central heating output selected (kW)');
    numeric(3, 'chPress', 'Dynamic gas inlet pressure (mbar)'); numeric(3, 'chFlow', 'Central heating flow temperature'); numeric(3, 'chReturn', 'Central heating return temperature');
    need(3, 'balanced', 'System balanced');
    if (isCombi(rec)) {
      numeric(3, 'dhwRate', 'Gas rate, hot water mode'); numeric(3, 'dhwPress', 'Gas inlet pressure at maximum rate (mbar)');
      numeric(3, 'coldTemp', 'Cold water inlet temperature'); need(3, 'outletsOk', 'Hot water checked at all outlets'); numeric(3, 'hotTemp', 'Hot water temperature');
    }
    numeric(3, 'maxCo', 'CO at maximum rate (ppm)'); numeric(3, 'maxCo2', 'CO₂ at maximum rate (%)'); need(3, 'flueCheck', 'Flue integrity check');
    if (isCombi(rec)) {
      need(4, 'hardWater', 'Hard water area'); need(4, 'scale', 'Water scale reducer / softener'); need(4, 'waterMeter', 'Water meter fitted');
      need(4, 'dhwVessel', 'Hot water expansion vessel'); need(4, 'prv', 'Pressure reducing valve');
    }
    need(4, 'condOk', 'Condensate drain installed correctly'); need(4, 'condTerm', 'Condensate point of termination'); need(4, 'condMethod', 'Condensate method of disposal');
    need(4, 'demoDone', 'Controls demonstrated to the customer'); need(4, 'litLeft', 'Literature explained and left'); need(4, 'regAdvised', 'Customer told to register the boiler');
    need(5, 'customerPresent', 'Customer present?'); need(5, 'engineerSig', "Engineer's signature");
    if (rec.customerPresent === 'Yes') { need(5, 'customerName', 'Client name (signing)'); need(5, 'customerSig', 'Client signature'); }
    return out;
  }

  function warnings(rec, s) {
    const w = [];
    if (!s.address || !s.phone || !s.engineerName) w.push('Business and engineer details are missing in Settings – they will be blank on the PDF.');
    if (!s.gasSafeReg) w.push('Your Gas Safe registration number is not set in Settings – it will be blank on the PDF.');
    if (!rec.customer.email) w.push('No customer email – you can still share the PDF from your phone.');
    const l = limitsFor(rec);
    const where = l.name ? ', the limit in the ' + l.name + ' manual. Check the boiler before you leave.' : '. Check it against the manufacturer\'s limit before you leave.';
    [['maximum', rec.maxCo, rec.maxCo2, l.coMax], ['minimum', rec.minCo, rec.minCo2, l.coMin]].forEach(([n, co, co2, coLim]) => {
      const x = ratio(co, co2); if (x !== null && x > l.ratio) w.push('The CO/CO₂ ratio at ' + n + ' rate is ' + x.toFixed(4) + ', above ' + l.ratio + where);
      const c = num(co); if (c !== null && c > coLim) w.push('CO at ' + n + ' rate is ' + c + ' ppm, above ' + coLim + ' ppm' + where);
    });
    return w;
  }

  return { STEPS, KIND, YN, PFN, UNIT, TERM, DISP, FLUE, PLUS, PARTS, WATER, num, blank, makeText, isCombi, plusFor, ratio, ratioText, LIMITS, limitsFor, limitsText, validate, warnings };
})();
