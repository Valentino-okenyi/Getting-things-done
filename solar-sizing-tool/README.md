# Solar Sizing Tool

An off-grid solar and battery sizing calculator built with plain HTML, CSS and JavaScript. No frameworks, no build step, no API.

Add your loads (watts, quantity, hours per day) and it works out the solar panels, battery bank, charge controller and inverter you need. A chart shows a simulated day of solar output, load and battery charge.

## Features

- Editable load list, with an example for a small AI camera station
- 12 V, 24 V and 48 V systems; lead-acid or lithium batteries
- Optional inverter for AC loads, with inverter losses included
- Battery bank layout (how many batteries in series and parallel)
- Charge controller and inverter sizing with a 25% safety margin
- Hourly chart of solar output, load and battery charge
- Remembers your inputs in the browser (localStorage)
- Responsive layout with automatic light and dark mode

## The maths

All formulas are in [`solar.js`](solar.js), kept free of any DOM code so they can be tested in Node.

| Quantity | Formula |
| --- | --- |
| Daily energy | sum of (watts × qty × hours); divided by inverter efficiency if AC |
| Array size | daily energy / (peak sun hours × system efficiency) |
| Battery energy | daily energy × days of autonomy / usable depth of discharge |
| Battery capacity | battery energy / system voltage (Ah) |
| Charge controller | installed panel watts / system voltage × 1.25 |
| Inverter | peak simultaneous load × 1.25 |

## Run it

Open `index.html` in any modern browser.

## Test the maths

```
node -e "const S=require('./solar.js'); console.log(S.size({loads:[{watts:10,qty:1,hours:24}],systemVoltage:12,sunHours:5,autonomyDays:1,dod:0.5,systemEff:0.75,panelWatts:200,batteryAh:100,batteryVolts:12}))"
```

## Limits

This is a planning aid, not a replacement for a proper site design. The example device wattages are typical estimates, so measure your own loads. Peak sun hours vary by location and season, so check a source such as a solar irradiance map for your site. The daily chart is a simplified simulation.

## What I practised

- Turning engineering formulas into clean, testable code
- Building a dynamic form and an SVG chart without a library
- Handling bad input safely (empty, negative or out-of-range values)
