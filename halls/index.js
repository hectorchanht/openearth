/* OpenEarth hall order — the one list of halls. The first hall is the default view (it stays out of
 * the URL). To add a hall: add its id here, add halls/<id>.js and halls/<id>-land.js
 * (`node tools/make-land.js <geojson> <id>`), and load both in index.html; `node test.js` checks all three.
 */
(function (root) {
  var ORDER = ['east-asia', 'south-east-asia'];
  if (typeof module !== 'undefined' && module.exports) module.exports = ORDER;
  else root.OpenEarthHallOrder = ORDER;
})(this);
