var express = require('express');
var router = express.Router();

const fs = require('fs');
const path = require('path');
const sync = require('csv-parse/sync');
const simplify = require('simplify-geojson');
const csv2geojson = require('csv2geojson');
const dir = '/home/portreekid/public_mycloud/fg_logging/';

var cron = require('node-cron');

const JsonDB = require('node-json-db').JsonDB;
const Config = require('node-json-db/dist/lib/JsonDBConfig').Config;

const dbWrite = new JsonDB(new Config("files", true, false, '/'));

//const dbRead = new JsonDB(new Config("files", true, false, '/'));

console.log('Started Cron ');

cron.schedule('* * * * *', () => {
  try {
//    dbRead.load();
    var fileCount = 100;
    console.log('Scanning ' + fileCount + ' files');
    var files = fs.readdirSync(dir).map(function (fileName) {
      var time = 1000000000;
      try {
        time = fs.statSync(dir + '/' + fileName).mtime.getTime();
      } catch (err) {
        console.log(err);
      }
      return {
        name: fileName,
        time: time
      };
    })
      .sort(function (a, b) { return - a.time + b.time; })
      .map(function (v) {
        //
        return [v.name, v.name.split("_")[0], v.time]
      })
      .filter(n => n[0].includes('csv'));
    var fileFilter = files
      .map(async (v) => {
        try {
          var existsInDB = await dbWrite.exists("/" + v[0]);
          //console.log(dir + v[0] + " exists " + existsInDB);
          return existsInDB;
        } catch (error) {
          console.error(error);
        }
      });
    Promise.all(fileFilter).then((bla) => bla.map((v, index) => { files[index][3] = v; return files[index] })
      //.map(v => { console.log("BLA " + fileCount + "\n" + v); return v; })
      .filter(v => v != undefined)
      .filter(v => v[3] != true)
      .filter(n => (--fileCount) > 0)
      .map(n => { console.log("Filecount " + fileCount + " " + n[0]); return n; })
      .forEach(
        n => {
          try {
            fs.readFile(dir + n[0], 'utf8', (err, data) => {
              try {
                if (err) {
                  console.error(err);
                  return;
                }
                //        console.log(data);
                console.log("Read " + dir + n[0]);

                var legs = '';
                var departure;
                var arrival;

                const records = sync.parse(data, {
                  columns: true,
                  delimiter: '\t',
                  skip_empty_lines: true,
                  relax_column_count: true
                });

                var lastLat = 0;
                var lastLon = 0;

                var uniquePoints = 0;
                records.forEach(line => {
                  if (lastLat!=line.Lat&&lastLon!=line.Lon) {
                    uniquePoints++;
                    lastLat = line.Lat;
                    lastLon = line.Lon;
                  }

                  departure = line.Departure;
                  arrival = line.Arrival;
                  var leg = line.Leg;
                  if (legs.length > 0 && legs.indexOf(leg) < 0) {
                    legs += "|" + leg;
                  }
                  if (legs.length == 0 && legs.indexOf(leg) < 0) {
                    legs += leg;
                  }
                  //console.log([departure, arrival, leg]);            
                }
                );
                n[3] = legs;
                n[4] = uniquePoints;
                n[5] = departure;
                n[6] = arrival;
                console.log("Storing ");
                dbWrite.push("/" + n[0], n);
                console.log("Stored " + n);
              } catch (err) {
                console.log(err);
              }

            });
          } catch (err) {
            console.error(err);
          }
        }
      )
    );
  } catch (err) {
    console.log(err);
  }
});



router.get('/aircraft', function (req, res, next) {

  console.log(req.query.filename);
  var filename = req.query.filename;

  var geoJsonFilename = path.join(dir, "aircraft", filename.replace("csv", "geoJson"));
  if (fs.existsSync( geoJsonFilename )) {
    res.send(fs.readFileSync(geoJsonFilename, 'utf8'));  
    return;
  }
  const csvString = fs.readFileSync(path.join(dir, filename), 'utf8');

  csv2geojson.csv2geojson(csvString, {
    delimiter: 'auto'
  },
    (x, points) => {
      var simplified = simplify(points, 0.0001);
      fs.writeFileSync(geoJsonFilename, JSON.stringify(simplified));
      res.send(simplified);
      return;
    });
});

router.get('/wps', function (req, res, next) {

  console.log(req.query.filename);
  var filename = req.query.filename;
  var geoJsonFilename = path.join(dir, "wps", filename.replace("csv", "geoJson"));
  if (fs.existsSync( geoJsonFilename )) {
    res.send(fs.readFileSync(geoJsonFilename, 'utf8'));  
    return;  
  }
  const csvString = fs.readFileSync(path.join(dir, filename), 'utf8');

  csv2geojson.csv2geojson(csvString, {
    latfield: 'WP Lat',
    lonfield: 'WP Lon',
    delimiter: 'auto'
  },
    (x, points) => {
      var simplified = simplify(points, 0.0001);
      console.log(typeof simplified);
      fs.writeFileSync(geoJsonFilename, JSON.stringify(simplified));
      res.send(simplified);
      return;
    });
});

router.get('/listFiles', function (req, res, next) {
  //  db.getData("/").then(files => res.send(files.map(element => { Object.entries(element)[0] })));
//  dbRead.getData("/").then(files => res.send(Object.entries(files).map(element => element[1])));
dbWrite.getData("/").then(files => res.send(Object.entries(files).map(element => element[1])));
});

module.exports = router;
