/* Three more forms on the same engine as the oil forms (oform-config.js): a breakdown / repair job sheet,
   an unvented hot water cylinder service record and a system cleanse and inhibitor record.
   These are this app's own records, in our own words. They are not industry forms and carry no
   scheme branding. The checks follow what cylinder makers and the HPA/HHIC guide to BS 7593 describe;
   anything else is written in Notes. Loaded after oform-config.js and before app.js. */
'use strict';
(() => {
  const f = (k, l, t, o) => Object.assign({ k, l, t }, o || {});
  const pick = (k, l, o, x) => f(k, l, 'pick', Object.assign({ o, other: o.includes('Other') }, x || {}));
  const pf = (k, l, x) => f(k, l, 'pfn', x);
  const yn = (k, l, x) => f(k, l, 'yn', x);
  const BOILER_MAKE = ['Worcester Bosch', 'Vaillant', 'Baxi', 'Ideal', 'Glow-worm', 'Vokera', 'Viessmann', 'Alpha', 'Ferroli', 'Grant', 'Firebird', 'Other'];
  const LOC = ['Kitchen', 'Utility room', 'Airing cupboard', 'Bathroom', 'Bedroom', 'Loft', 'Garage', 'Outside', 'Other'];
  const BRAND = ['Fernox', 'Sentinel', 'Adey', 'Other'];
  const makeModel = r => [OFORM.val(r, 'make'), r.f.model].filter(Boolean).join(' ');

  OFORM.add('jobsheet', {
    trade: 'any',
    name: 'Breakdown and repair job sheet', short: 'Job sheet', subj: 'Breakdown and Repair Job Sheet',
    pdf: 'BREAKDOWN AND REPAIR JOB SHEET', sub: 'Record of a breakdown or repair visit: the fault, what was found and the work done.',
    prefix: 'JOB', dateLabel: 'Date of visit', price: '', desc: 'Breakdown / repair visit', renew: false, docNote: '',
    foot: 'THIS JOB SHEET RECORDS THE FAULT, THE WORK CARRIED OUT AND THE CONDITION OF THE APPLIANCE WHEN THE ENGINEER LEFT.',
    sections: [
      { h: 'Appliance', fields: [
        pick('appType', 'What is the job on?', ['Gas boiler', 'Oil boiler', 'Hot water cylinder', 'Heating system', 'Gas fire', 'Cooker or hob', 'Other']),
        pick('make', 'Make', BOILER_MAKE, { opt: 1 }), f('model', 'Model', 'txt', { opt: 1 }),
        f('gc', 'Gas Council number', 'txt', { opt: 1, caps: 1 }), f('serial', 'Serial number', 'txt', { opt: 1, caps: 1 }),
        pick('location', 'Where is it?', LOC, { opt: 1 })
      ] },
      { h: 'Fault', fields: [
        f('reported', 'Fault reported by the customer', 'area'),
        f('faultCode', 'Fault code shown', 'txt', { opt: 1, caps: 1 }),
        f('found', 'What you found', 'area', { photo: 'Photo of what you found' })
      ] },
      { h: 'Work done', fields: [
        f('work', 'Work carried out', 'area', { photo: 'Photo of the work done' }),
        f('parts', 'Parts fitted', 'area', { opt: 1 }),
        f('hours', 'Time on site (hours)', 'num', { opt: 1, u: 'hours' }),
        pick('outcome', 'Result', ['Fixed', 'Made safe, return visit needed', 'Parts ordered, return visit needed', 'Not fixed, see notes']),
        f('partsNeeded', 'Parts to order', 'area', { when: ['outcome', v => v === 'Parts ordered, return visit needed'] })
      ] },
      { h: 'Safety', fields: [
        pf('tight', 'Gas tightness test (if the gas supply was disturbed)'),
        pf('combustion', 'Combustion / flue gas reading within the maker’s figures'),
        f('co2', 'CO₂ (%)', 'num', { opt: 1, u: '%' }), f('co', 'CO (ppm)', 'num', { opt: 1, u: 'ppm' }), f('ratio', 'CO/CO₂ ratio', 'num', { opt: 1 }),
        yn('safe', 'Is the appliance left safe to use?', { stamp: 'NO' }),
        yn('warnIssued', 'Has a warning notice been issued?', { when: ['safe', v => v === 'NO'] }),
        f('notes', 'Notes', 'area', { opt: 1 })
      ] }
    ],
    sum: r => [['Job on', [OFORM.val(r, 'appType'), makeModel(r)].filter(Boolean).join(' · ')], ['Fault', r.f.reported], ['Result', OFORM.val(r, 'outcome')], ['Safe to use', r.f.safe]],
    stamp: r => r.f.safe === 'NO', stampText: 'NOT SAFE TO USE'
  });

  OFORM.add('unvented', {
    trade: 'any',
    name: 'Unvented cylinder service record', short: 'Unvented cylinder', subj: 'Unvented Hot Water Cylinder Service Record',
    pdf: 'UNVENTED HOT WATER CYLINDER SERVICE RECORD', sub: 'Record of the service of an unvented (mains pressure) hot water cylinder.',
    prefix: 'UVC', dateLabel: 'Date of service', price: 'priceUnv', desc: 'Unvented hot water cylinder service', renew: true, docNote: 'Your next cylinder service is due by',
    foot: 'THIS RECORD SHOWS THE CHECKS CARRIED OUT ON THE UNVENTED HOT WATER CYLINDER AT THE VISIT DATED ABOVE. FOLLOW THE CYLINDER MAKER’S INSTRUCTIONS.',
    sections: [
      { h: 'Cylinder', fields: [
        pick('make', 'Cylinder make', ['Heatrae Sadia (Megaflo)', 'Gledhill', 'Joule', 'Telford', 'Kingspan', 'Worcester Bosch', 'Vaillant', 'Ariston', 'OSO', 'Other']),
        f('model', 'Model', 'txt', { opt: 1 }), f('serial', 'Serial number', 'txt', { opt: 1, caps: 1 }),
        f('capacity', 'Capacity (litres)', 'num', { opt: 1, u: 'litres' }),
        pick('heating', 'How is it heated?', ['Boiler (indirect)', 'Immersion only (direct)', 'Heat pump', 'Other']),
        pick('location', 'Where is it?', ['Airing cupboard', 'Loft', 'Garage', 'Utility room', 'Other'])
      ] },
      { h: 'Safety valves', fields: [
        f('i1', 'Open each valve by hand: water should discharge through the tundish and the valve should reseat.', 'info'),
        pf('trv', 'Temperature and pressure relief valve'),
        pf('erv', 'Expansion relief valve'),
        pf('discharge', 'Tundish and discharge pipe: visible, clear and safely ended')
      ] },
      { h: 'Water supply and expansion', fields: [
        f('inPress', 'Incoming mains pressure (bar)', 'num', { opt: 1, u: 'bar' }),
        pf('strainer', 'Inlet strainer cleaned'),
        pf('prv', 'Pressure reducing valve working'),
        f('prvSet', 'Pressure reducing valve setting (bar)', 'num', { opt: 1, u: 'bar' }),
        pf('expansion', 'Expansion vessel or air gap checked (recharged if needed)'),
        f('vesselPress', 'Expansion vessel charge pressure (bar)', 'num', { opt: 1, u: 'bar' })
      ] },
      { h: 'Heating and controls', fields: [
        pf('stat', 'Cylinder thermostat'),
        pf('cutout', 'Overheat (high limit) cut-out'),
        pf('valve', 'Motorised valve'),
        pf('immersion', 'Immersion heater and its thermostat'),
        pf('leaks', 'No leaks from the cylinder and its fittings'),
        f('hwTemp', 'Hot water temperature at the nearest tap (°C)', 'num', { opt: 1, u: '°C' })
      ] },
      { h: 'Result', fields: [
        yn('safe', 'Is the cylinder left safe to use?', { stamp: 'NO' }),
        f('notes', 'Notes', 'area', { opt: 1 }),
        f('renewal', 'Next service due by', 'date', { top: 1 })
      ] }
    ],
    sum: r => [['Cylinder', makeModel(r)], ['Checks failed', String(OFORM.failCount(r))], ['Safe to use', r.f.safe], ['Next service', r.renewal ? r.renewal.split('-').reverse().join('/') : '']],
    stamp: r => r.f.safe === 'NO', stampText: 'NOT SAFE TO USE'
  });

  OFORM.add('cleanse', {
    trade: 'any',
    name: 'System cleanse and inhibitor record', short: 'System cleanse', subj: 'System Cleanse and Inhibitor Record',
    pdf: 'SYSTEM CLEANSE AND INHIBITOR RECORD', sub: 'Record of the cleaning, flushing and protection of a central heating system.',
    prefix: 'SCR', dateLabel: 'Date of work', price: 'priceCln', desc: 'Central heating system clean and inhibitor', renew: false, docNote: '',
    foot: 'THIS RECORD SHOWS HOW THE HEATING SYSTEM WAS CLEANED, FLUSHED AND PROTECTED ON THE DATE ABOVE. KEEP IT WITH THE BOILER PAPERWORK.',
    sections: [
      { h: 'System', fields: [
        pick('why', 'Why was the system cleaned?', ['New boiler on an existing system', 'New system', 'Sludge or poor circulation', 'Annual maintenance', 'Other']),
        f('boiler', 'Boiler make and model', 'txt', { opt: 1 }),
        f('rads', 'Number of radiators', 'num', { opt: 1 }),
        f('volume', 'System water volume (litres)', 'num', { opt: 1, u: 'litres' })
      ] },
      { h: 'Clean and flush', fields: [
        pick('method', 'How was it flushed?', ['Power flush', 'Mains pressure flush', 'Gravity flush', 'Other']),
        pick('cleanerBrand', 'Cleaner brand', BRAND), f('cleanerProduct', 'Cleaner product', 'txt'),
        f('cleanTime', 'How long the cleaner circulated', 'txt', { opt: 1, ph: 'e.g. 1 hour' }),
        yn('clear', 'Flushed until the water ran clear?'),
        f('tdsMains', 'Mains water TDS (ppm)', 'num', { opt: 1, u: 'ppm' }), f('tdsSystem', 'System water TDS after flushing (ppm)', 'num', { opt: 1, u: 'ppm' })
      ] },
      { h: 'Filter and inhibitor', fields: [
        pick('filter', 'System filter', ['Fitted today', 'Already fitted, cleaned', 'Not fitted']),
        f('filterMake', 'Filter make and model', 'txt', { opt: 1, when: ['filter', v => v && v !== 'Not fitted'] }),
        pick('inhibBrand', 'Inhibitor brand', BRAND), f('inhibProduct', 'Inhibitor product', 'txt'),
        f('inhibQty', 'Amount of inhibitor added', 'txt', { ph: 'e.g. 500 ml' }),
        pf('inhibTest', 'Inhibitor level tested on site'),
        f('testKit', 'Test kit used', 'txt', { opt: 1 })
      ] },
      { h: 'Result', fields: [
        f('notes', 'Notes', 'area', { opt: 1 })
      ] }
    ],
    sum: r => [['Reason', OFORM.val(r, 'why')], ['Flush', OFORM.val(r, 'method')], ['Cleaner', [OFORM.val(r, 'cleanerBrand'), r.f.cleanerProduct].filter(Boolean).join(' ')], ['Inhibitor', [OFORM.val(r, 'inhibBrand'), r.f.inhibProduct, r.f.inhibQty].filter(Boolean).join(' ')], ['Filter', r.f.filter]],
    stamp: () => false
  });
})();
