'use strict';
// Named semantic fault sites in the pinned generated paint(A), including its delegated solar
// CSS writer. A helper ID denotes failure at entry, not exhaustive coverage of its internals.
// --rain-op and the data permissions are writers of weather effects; the factual list below
// names paintWeatherHeader's individual DOM writers, including its optional associations.
const optionalPaintSites=Object.freeze([
  'beginSkyScene','isMotionReduced',
  '--accent','--accent2','--text','--g1','--g2','--g3','--glow','--horizon','--sunx','--suny',
  'paintSolarPresentation','--sunamt','--sunbodyamt','--sunlow','--suncore','--sunmid','--sunprofile',
  '--sundisc','--sunlift','--sunx2','--sunvx','--sunvy','--sunray','--sunpulse','--sunflat',
  '--stars','--mw','--mwtilt','--star-turb','--moonocc','--starblur','--moonfeat','--moonbeam','--moongrp',
  'Moon.request','Moon.surface','--moon-sky','--mgo','refreshStarAppearance','--mrad','--heat','--warm','--cool','--frost',
  '--wind-dir','--rain-slant','--rain-angle','dataset.rainLight','--snow-slant','--rain-op','applyCloudState',
  '--ray','--grain','--antix','--belt','--airglow','--aurora','--sunhalo','--sundogs','--sunpillar','--pillarcol','--anticrep',
  '--mparhelia','dataset.fx','dataset.precip','dataset.lightning','rememberWeatherEffects','--mhalo','--mcorona',
  '.dbglayers.textContent','commitSkyScene','SkyHost.notify'
]);
const factualWriterSites=Object.freeze([
  '#wi.textContent','#wi.title','#wi.role','#wi.aria-label','#wt.textContent','#weather-information.textContent',
  '#wi.aria-describedby','.buckle.aria-describedby'
]);
module.exports={optionalPaintSites,factualWriterSites};
