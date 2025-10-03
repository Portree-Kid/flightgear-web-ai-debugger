
exports.aircraft = async function (filename, cb) {
  var data = "hello";
  await $.get("/tracks/aircraft", "filename=" + filename, function (response) {
    console.log(response);
    data = response;
  }).error(function (err) {
    alert("Could not load aircraft " + err);
  });

  return data;
};

exports.wps = async function (filename, cb) {
  var data = "hello";
  await $.get("/tracks/wps", "filename=" + filename, function (response) {
    console.log(response);
    data = response;
    console.log(data);
  }).error(function (err) {
    alert("Could not load waypoints " + err);
  });
  console.log(data);
  return data;
};

exports.listFiles = async function () {
  var data = "hello";
  await $.get("/tracks/listFiles", function (response) {
    // console.log(response);
    data = response;
  }).error(function (err) {
    alert("Could not list files " + JSON.stringify(err));
  });

  return data;
};

