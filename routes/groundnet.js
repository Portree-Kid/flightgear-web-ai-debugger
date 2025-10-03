var express = require('express');
var router = express.Router();

const fs = require('fs');
const path = require('path');

const dir = '/home/portreekid/main/Airports';


router.get('/', function (req, res, next) {

  console.log(req.query.icao);
  var icao = req.query.icao;

  var directory = path.join(dir, icao[0], icao[1], icao[2]);
  

  var geoJsonFilename = path.join(directory, icao + ".groundnet.xml");
  console.log(directory);
  console.log(geoJsonFilename);
  if (fs.existsSync( geoJsonFilename )) {
    res.send(fs.readFileSync(geoJsonFilename, 'utf8'));  
    return;
  }
  res.send(geoJsonFilename);

});
module.exports = router;
