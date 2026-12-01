Local globe rendering dependencies

d3-array 3.2.4: https://github.com/d3/d3-array (ISC license in d3-array.LICENSE)
d3-geo 3.1.1: https://github.com/d3/d3-geo (ISC license in d3-geo.LICENSE)
Land data: Natural Earth, public domain, via world-atlas 2.0.2 land-110m.json.
Satellite texture: NASA/Goddard Space Flight Center Scientific Visualization Studio,
Blue Marble imagery courtesy of Reto Stockli (NASA/GSFC) and NASA's Earth Observatory.
https://svs.gsfc.nasa.gov/2915/
https://github.com/topojson/world-atlas
https://www.naturalearthdata.com/about/terms-of-use/

Only land geometry is used. No visitor dataset is downloaded or stored.
The current visitor's approximate coordinates are fetched from FreeIPAPI (ipwho.is is tried only if the first lookup fails) and held in browser memory.
https://freeipapi.com/docs
https://ipwhois.io/documentation
A request is made when the widget initializes and when the visitor retries after a failure.
The location provider receives the request IP. The website does not send coordinates to its own server,
use browser GPS, persist locations, or track historical visitors.
Free service limits or network restrictions can prevent location lookup; globe controls still work.
