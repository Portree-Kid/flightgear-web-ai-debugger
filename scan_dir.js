const fs = require('fs');
const path = require('path');
const sync = require('csv-parse/sync');

const { Worker, isMainThread, parentPort } = require('worker_threads');

const db = require('./db');

var fileCount = 1000;

parentPort.on('message', (dir) => {
  console.log(dir);
  fs.readdir(dir, (err, files) => scanDir(dir, files));
});

function scanDir(dir, params) {
  try {
    fileCount = 1000;
    var files = params.map(function (fileName) {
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
          var existsInDB = db.existsInDB(v[0]);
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
      .map(v => { v[4] = --fileCount; return v; })
      .filter(n => n[4] > 0)
      .map(n => { console.log("Filecount " + n[4] + " " + n[0]); return n; })
      .forEach(
        n => {
          try {
            fs.readFile(dir + n[0], 'utf8', (err, data) => {
              try {
                var fileCount = n[4];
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

                var lastLat = 200;
                var lastLon = 200;

                var uniquePoints = 0;
                var wasBlocked = false;
                records.forEach(line => {
                  if (lastLat != line.Lat && lastLon != line.Lon) {
                    uniquePoints++;
                    lastLat = line.Lat;
                    lastLon = line.Lon;
                  }

                  wasBlocked |= line.blockerId > 0;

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
                n[7] = wasBlocked;
                console.log(`Storing /${n[0]}`);
                parentPort.postMessage({ path: "/" + n[0], data: n });
                //dbWrite.push("/" + n[0], n);
                console.log(`Stored ${fileCount} Data ${n} `);
                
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
    console.log("Scanned");
  } catch (err) {
    console.log(err);
  }

}
