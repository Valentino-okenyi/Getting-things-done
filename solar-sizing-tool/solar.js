/*
 * Off-grid solar sizing maths. Pure functions, no DOM, so they can be tested in Node.
 *
 * Inputs (object):
 *   loads:        [{ name, watts, qty, hours }]
 *   systemVoltage: 12 | 24 | 48
 *   sunHours:     peak sun hours per day (kWh/m2/day equivalent)
 *   autonomyDays: days the battery must carry the loads with no sun
 *   dod:          usable depth of discharge, 0-1 (lead-acid ~0.5, lithium ~0.8)
 *   systemEff:    panel-to-battery efficiency, 0-1 (wiring, controller, heat, dust)
 *   useInverter:  true if loads are AC and run through an inverter
 *   inverterEff:  inverter efficiency, 0-1
 *   panelWatts:   rating of one panel
 *   batteryAh:    capacity of one battery
 *   batteryVolts: voltage of one battery (usually 12)
 */
(function (root) {
  function num(v, fallback) {
    var n = Number(v);
    return isFinite(n) ? n : fallback;
  }

  function size(input) {
    var loads = (input.loads || []).map(function (l) {
      return {
        name: l.name || "Load",
        watts: Math.max(0, num(l.watts, 0)),
        qty: Math.max(0, num(l.qty, 0)),
        hours: Math.min(24, Math.max(0, num(l.hours, 0)))
      };
    });

    var V = num(input.systemVoltage, 12);
    var sun = Math.max(0.1, num(input.sunHours, 5));
    var days = Math.max(0, num(input.autonomyDays, 1));
    var dod = Math.min(1, Math.max(0.1, num(input.dod, 0.5)));
    var sysEff = Math.min(1, Math.max(0.1, num(input.systemEff, 0.75)));
    var invEff = Math.min(1, Math.max(0.5, num(input.inverterEff, 0.9)));
    var panelW = Math.max(1, num(input.panelWatts, 200));
    var battAh = Math.max(1, num(input.batteryAh, 100));
    var battV = Math.max(1, num(input.batteryVolts, 12));
    var inv = !!input.useInverter;

    var loadWh = 0;   // energy the loads use per day
    var loadW = 0;    // all loads on at once (worst case)
    loads.forEach(function (l) {
      loadWh += l.watts * l.qty * l.hours;
      loadW += l.watts * l.qty;
    });

    // Energy the battery side must supply per day (inverter losses included).
    var dailyWh = inv ? loadWh / invEff : loadWh;

    var arrayW = dailyWh / (sun * sysEff);
    var panels = arrayW > 0 ? Math.ceil(arrayW / panelW) : 0;
    var installedW = panels * panelW;

    var batteryWh = (dailyWh * days) / dod;
    // Battery bank sized for the requested days of autonomy (0 days gives a zero-size bank).
    var batteryAh = batteryWh / V;
    var series = Math.max(1, Math.round(V / battV));
    var parallel = batteryAh > 0 ? Math.ceil(batteryAh / battAh) : 0;
    var batteries = series * parallel;

    var controllerA = installedW > 0 ? (installedW / V) * 1.25 : 0;
    var inverterW = inv ? loadW * 1.25 : 0;

    return {
      loads: loads,
      loadWh: loadWh,
      loadW: loadW,
      dailyWh: dailyWh,
      arrayW: arrayW,
      panels: panels,
      installedW: installedW,
      batteryWh: batteryWh,
      batteryAh: batteryAh,
      series: series,
      parallel: parallel,
      batteries: batteries,
      controllerA: controllerA,
      inverterW: inverterW,
      params: { V: V, sun: sun, days: days, dod: dod, sysEff: sysEff, invEff: invEff, inv: inv, panelW: panelW, battAh: battAh }
    };
  }

  /*
   * Illustrative 24 h simulation, hourly steps starting at midnight with a full battery.
   * Assumptions (shown to the user): solar output follows a half-sine between 06:00 and 18:00,
   * scaled so a day's total equals installedW x sunHours x systemEff; the load is spread evenly
   * over 24 h. Real loads and weather will differ.
   */
  function simulateDay(result) {
    var p = result.params;
    var capacity = result.batteryWh > 0 ? result.batteryWh : 0;
    var usable = capacity * p.dod;
    var dayGen = result.installedW * p.sun * p.sysEff; // Wh per day
    var shape = [];
    var shapeSum = 0;
    for (var h = 0; h < 24; h++) {
      var s = h >= 6 && h < 18 ? Math.sin((Math.PI * (h + 0.5 - 6)) / 12) : 0;
      shape.push(s);
      shapeSum += s;
    }
    var hourlyLoad = result.dailyWh / 24;
    var soc = usable; // Wh in the usable window, battery starts full
    var out = [];
    // Run two days and report the second, so the battery starts the day from its true state
    // (not an artificial full charge at midnight).
    for (var step = 0; step < 48; step++) {
      var i = step % 24;
      var gen = shapeSum > 0 ? (dayGen * shape[i]) / shapeSum : 0;
      soc = Math.min(usable, Math.max(0, soc + gen - hourlyLoad));
      if (step >= 24) {
        out.push({ hour: i, gen: gen, load: hourlyLoad, soc: usable > 0 ? (soc / usable) * 100 : 0 });
      }
    }
    var minPct = 100;
    out.forEach(function (h) { if (h.soc < minPct) minPct = h.soc; });
    return { hours: out, minSocPct: usable > 0 ? minPct : 0, dayGen: dayGen };
  }

  var api = { size: size, simulateDay: simulateDay };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Solar = api;
})(typeof window !== "undefined" ? window : this);
