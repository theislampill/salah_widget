'use strict';

// One receiving interface. Acquisition and each lane's registered criteria stay
// explicit; loading this module or passing a schema check qualifies no capture.
module.exports = Object.freeze({
  ...require('./marker.cjs'),
  ...require('./native-cadence.cjs'),
  ...require('./x11-output.cjs'),
  ...require('./lunar-observation.cjs'),
  ...require('./png.cjs'),
});
