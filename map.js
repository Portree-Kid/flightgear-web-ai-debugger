var $ = require('jquery');
const { convert } = require('geo-coordinates-parser');

const { readGroundnetXML } = require('./groundnet');

// generates a key from the item's coordinates.
function keyFor(item) {
  return item.geometry.coordinates[0] + ':' + item.geometry.coordinates[1];
}

function removeDuplicates(arr) {
  try {
    // index the entries by their coordinates such that
    // indexed['lat:lng'] == the entry.
    var indexed = {};
    if (arr.features == undefined)
      return;
    arr.features.forEach(function (item) {
      // a duplicate key will replace the existing entry
      indexed[keyFor(item)] = item;
    });

    // turn the results back into an array of just values.
    var result = Object.keys(indexed).map(function (k) {
      return indexed[k];
    });
    return result;

  } catch (error) {
    console.error(error);
  }
}

function latLngToTurf(turfPoint) {
  return [turfPoint.decimalLongitude, turfPoint.decimalLatitude];
}

function turfToLatLng(turfPoint) {
  return [turfPoint.geometry.coordinates[1].toFixed(6), turfPoint.geometry.coordinates[0].toFixed(6)];
}

var myStyleWPS = {
  "color": "#ff0000",
  "weight": 5,
  "opacity": 0.65
};

var myStyleAircraft = {
  "color": "#00ff00",
  "weight": 5,
  "opacity": 0.65
};

var geojsonMarkerOptionsWPS = {
  radius: 5,
  fillColor: "#ff0000",
  color: "#000",
  weight: 1,
  opacity: 1,
  fillOpacity: 0.8
};

var geojsonMarkerOptions = {
  radius: 5,
  fillColor: "#ff7800",
  color: "#000",
  weight: 1,
  opacity: 1,
  fillOpacity: 0.8
};

//require('leaflet');
var L = require('leaflet');
const turf = require('turf');
require('leaflet-easybutton');

window.onload = function (e) {
  initMap();
}

var pointerLayer;
var wpLayer;
var aircraftLayer;
var groundnetLayerDep;
var groundnetLayerArr;

var sidebar;

var pointIndex = 0;


var mymap;

function initMap() {

  var fontawesome = require('@fortawesome/fontawesome-free');

  require('leaflet-sidebar-v2');
  const mapDiv = document.getElementById("map");
  console.log(mapDiv);
  mymap = L.map(mapDiv);
  try {
    var mapCenter = JSON.parse(window.localStorage['mapView']);
    mymap.setView([mapCenter.lat, mapCenter.lng], mapCenter.zoom);
  } catch (error) {
    mymap.setView([-33.9456200282, 151.167449999], 15);
  }
  mymap.on("moveend", function (e) {
    var view = {
      lat: mymap.getCenter().lat,
      lng: mymap.getCenter().lng,
      zoom: mymap.getZoom()
    };
    window.localStorage['mapView'] = JSON.stringify(view);
  });
  mymap.on('zoomend', function () {
    const zoomLevel = mymap.getZoom();
    const iconSize = zoomLevel;
    for (const marker of groundnetLayerDep.getLayers()) {
      if (marker instanceof L.HoldNode || marker instanceof L.RunwayNode) {
        const icon = marker.getIcon();
        console.log(icon.options);
        console.log(icon.options.iconSize);
        console.log(icon.options.iconAnchor);
        icon.options.iconSize = [iconSize, iconSize];
        icon.options.iconAnchor = [iconSize / 2, iconSize / 2];
        marker.setIcon(icon);
      }
    }
    for (const marker of groundnetLayerArr.getLayers()) {
      if (marker instanceof L.HoldNode || marker instanceof L.RunwayNode) {
        const icon = marker.getIcon();
        console.log(icon.options);
        console.log(icon.options.iconSize);
        console.log(icon.options.iconAnchor);
        icon.options.iconSize = [iconSize, iconSize];
        icon.options.iconAnchor = [iconSize / 2, iconSize / 2];
        marker.setIcon(icon);
      }
    }
    for (const marker of aircraftLayer.getLayers()) {
      console.log(marker instanceof L.LayerGroup);
      if (marker instanceof L.LayerGroup) {
        for (const innerMarker of marker.getLayers()) {
          if (innerMarker instanceof L.Marker) {
            const icon = innerMarker.getIcon();
            console.log(icon.options);
            console.log(icon.options.iconSize);
            console.log(icon.options.iconAnchor);
            icon.options.iconSize = [iconSize, iconSize];
            icon.options.iconAnchor = [iconSize / 2, iconSize / 2];
            innerMarker.setIcon(icon);
          }
        }
      }
      console.log(marker instanceof L.Marker);
      if (marker instanceof L.Marker) {        
        const icon = marker.getIcon();
        console.log(icon.options);
        console.log(icon.options.className);
        console.log(icon.options.iconSize);
        console.log(icon.options.iconAnchor);
        icon.options.iconSize = [iconSize, iconSize];
        icon.options.iconAnchor = [iconSize / 2, iconSize / 2];
        marker.setIcon(icon);
      }
    }
  });


  const resizeObserver = new ResizeObserver(() => {
    mymap.invalidateSize();
  });

  resizeObserver.observe(mapDiv);

  var OpenStreetMap_Mapnik = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  });
  OpenStreetMap_Mapnik.addTo(mymap);
  /*
    L.tileLayer('https://api.mapbox.com/styles/v1/{id}/tiles/{z}/{x}/{y}?access_token=pk.eyJ1IjoicG9ydHJlZWtpZCIsImEiOiJja3J2MHRoMWUwMjNhMnhydjU4YWZ6M2NlIn0.FhO4Ws1SHJbPMUFIa6UZVw', {
    maxZoom: 24,
    attribution: 'Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, ' +
      'Imagery © <a href="https://www.mapbox.com/">Mapbox</a>',
    id: 'mapbox/streets-v11',
    tileSize: 512,
    zoomOffset: -1
  }).addTo(mymap);
  */

  const backend = require('./backend');

  pointerLayer = L.featureGroup().addTo(mymap);
  wpLayer = L.featureGroup().addTo(mymap);
  aircraftLayer = L.featureGroup().addTo(mymap);

  aircraftLayer.on("layeradd", function (layerEvent) {
    //    console.warn(layerEvent.layer);
    //    console.warn(layerEvent.target);
    if (layerEvent.layer.getBounds().isValid()) {
      mymap.fitBounds(layerEvent.layer.getBounds());
    } else {
      console.warn("Bounds not valid " + layerEvent.layer);
    }

  });

  groundnetLayerDep = L.featureGroup().addTo(mymap);
  groundnetLayerArr = L.featureGroup().addTo(mymap);

  var layers = { "Waypoints": wpLayer, "Aircraft": aircraftLayer, "Groundnet Departure": groundnetLayerDep, "Groundnet Arrival": groundnetLayerArr };
  L.control.layers({}, layers).addTo(mymap);

  // Sidebar   
  sidebar = L.control.sidebar({
    autopan: true,       // whether to maintain the centered map point when opening the sidebar
    closeButton: true,    // whether t add a close button to the panes
    container: 'sidebar', // the DOM container or #ID of a predefined sidebar container that should be used
    position: 'left',     // left or right
  }).addTo(mymap);
  sidebar.on('content', function (e) {
    var hostDiv = sidebar.getContainer().getElementsByClassName("files-content")[0];
    hostDiv.innerHTML = "";
    const gridjs = require('gridjs');
    const mygrid = new gridjs.Grid({
      search: true,
      columns: [
        { name: "File", hidden: true },
        {
          name: "CS",
          //map_module.readFile('${f}')
          formatter: (_, row) => gridjs.html(`<a onclick="map_module.readFile('${row.cells[0].data}','${row.cells[5].data}','${row.cells[6].data}' )">${row.cells[1].data
            }</a>`),
            sort: true,
            width: '100px'
        },
        { name: "Time", hidden: true },
        { name: "Legs",sort: true},
        { name: "Nodes",sort: true},
        { name: "Dep", sort: true},
        { name: "Arr", sort: true}],
      data: [
      ],
      style: {
        'gridjs-search-input': {
          'width': '200px'
        },
        'input.gridjs-input': {
          'font-size': '10px',
          'padding': '10px',
        },
        header: {
          'font-size': '10px',
          'padding-left': '10px',
          'padding-right': '10px'
        },
        table: {
          'font-size': '10px',
          'padding': '10px',
        },
        th: {
          'font-size': '10px',
          'padding': '10px',
        },
        td: {
          'font-size': '10px',
          'padding': '10px',
        }
      }
    }).render(sidebar.getContainer().getElementsByClassName("files-content")[0]);

    backend.listFiles().then(files => {
      //console.log(files);
      mygrid.updateConfig({
        data: files
      }).forceRender();
    });
  })
  L.easyButton('fa-step-backward', function (btn, map) {
    pointIndex -= 10;
    console.log(aircraftLayer.getLayer(pointIndex));
  }).addTo(mymap);
  L.easyButton('fa-step-forward', function (btn, map) {
    pointIndex += 10;
    aircraftLayer.getLayers()[0].eachLayer(function (l) {
      if (pointIndex == Number(l.feature.properties.Index)) {
        mymap.setView(l.getLatLng(), mymap.getZoom());
        console.log(l);
      }
    });
    console.log();
  }).addTo(mymap);
  var departureButton = L.easyButton('fa-plane-departure', function (btn, map) {
    mymap.fitBounds(groundnetLayerDep.getBounds());
  }, 'Departure');
  departureButton.addTo(mymap);
  var arrivalButton = L.easyButton('fa-plane-arrival', function (btn, map) {
    mymap.fitBounds(groundnetLayerArr.getBounds());
  }, 'Arrival').addTo(mymap);
  arrivalButton.addTo(mymap);
}

exports.readFile = function (filename, dep, arr) {

  document.getElementsByClassName('flight_box')[0].innerHTML = filename + " " + dep + " -> " + arr;

  window.localStorage['dep'] = dep;
  window.localStorage['arr'] = arr;


  groundnetLayerDep.clearLayers();
  readGroundnetXML(dep, groundnetLayerDep);
  groundnetLayerArr.clearLayers();
  readGroundnetXML(arr, groundnetLayerArr);

  const backend = require('./backend');

  pointerLayer.clearLayers();
  backend.wps(filename).then((data) => {
    console.log(data);
    //var wpsJSON = JSON.parse(data);

    if (typeof data == 'string') {
      data = JSON.parse(data);
    }
    wpLayer.clearLayers();
    L.geoJson(data, {
      pointToLayer: function (feature, latlng) {
        return L.circleMarker(latlng, geojsonMarkerOptionsWPS).bindTooltip(feature.properties['Name']);
      }
    }).addTo(wpLayer);
    /*
    if (wpLayer.getBounds().isValid()) {
      mymap.fitBounds(wpLayer.getBounds());
    } else {
      console.warn("Bounds not valid");
    }
    */
  }
  );
  var geojsonMarkerOptions = {
    radius: 5,
    fillColor: "#ff7800",
    color: "#000",
    weight: 1,
    opacity: 1,
    fillOpacity: 0.8,
  };

  const fontAwesomeIcon = L.divIcon({
    html: '<i class="fa-solid fa-circle-pause"></i>',
    color: "#d71a1a",
    iconSize: [20, 20],
    iconAnchor: [-10, -10],
    className: 'myDivIcon'
  });
  var geojsonWarningMarkerOptions = {
    radius: 5,
    fillColor: "#ffee00",
    color: "#d71a1a",
    weight: 1,
    opacity: 1,
    fillOpacity: 0.8,
    icon: fontAwesomeIcon
  };

  backend.aircraft(filename).then((data) => {
    aircraftLayer.clearLayers();
    if (typeof data == 'string') {
      data = JSON.parse(data);
    }
    L.geoJson(data, {
      pointToLayer: function (feature, latlng) {
        //        console.log(feature.properties);          
        var dist = L.latLng(latlng).distanceTo([feature.properties['WP Lat'], feature.properties['WP Lon']]);
        var aircraft;
        if (feature.properties['blockerId'] > 0) {
          aircraft = L.marker(latlng, geojsonWarningMarkerOptions).bindTooltip(
            feature.properties.Name + "<BR>" +
            "DistToGo : " + Math.round(feature.properties.dist_to_go_m * 1000) / 1000 + "<BR>" +
            "Speed : " + Math.round(feature.properties.speed * 1000) / 1000 + "<BR>" +
            "TGT Speed : " + Math.round(feature.properties.tgt_speed * 1000) / 1000 + "<BR>" +
            "Blocked By : " + feature.properties.blockerId + "<BR>"
          );
        } else {
          switch (Number(feature.properties.Leg)) {
            case 0:
              geojsonMarkerOptions.fillColor = '#ffff00';              
              break;
            case 1:
              geojsonMarkerOptions.fillColor = '#ff7800';              
              break;
            case 2:
              geojsonMarkerOptions.fillColor = '#ffff00';              
              break;
            case 3:
              geojsonMarkerOptions.fillColor = '#ff7800';              
              break;
            case 4:
              geojsonMarkerOptions.fillColor = '#ffff00';              
              break;
            case 5:
              geojsonMarkerOptions.fillColor = '#ff7800';              
              break;
            case 6:
              geojsonMarkerOptions.fillColor = '#ffff00';              
              break;
            case 7:
              geojsonMarkerOptions.fillColor = '#ff7800';              
              break;
            case 8:
              geojsonMarkerOptions.fillColor = '#ffff00';              
              break;
          
            default:
              break;
          }
          aircraft = L.circleMarker(latlng, geojsonMarkerOptions).bindTooltip(
            feature.properties.Name + "(" + feature.properties.Leg + ")<BR>" +
            "DistToGo : " + Math.round(feature.properties.dist_to_go_m * 1000) / 1000 + "<BR>" +
            "Speed : " + Math.round(feature.properties.speed * 1000) / 1000 + "<BR>" +
            "TGT Speed : " + Math.round(feature.properties.tgt_speed * 1000) / 1000 + "<BR>"
          );
        }
        aircraft.on("click", event => {
          console.log(feature.properties);
          pointerLayer.clearLayers();
          var polyline = L.polyline([latlng, [feature.properties['WP Lat'], feature.properties['WP Lon']]], { color: 'red', interactive: false }).addTo(pointerLayer);
          var point = turf.point([Number(latlng.lng), Number(latlng.lat)]);
          var distance = Number(feature.properties.dist_to_go_m) / 1000;
          var bearing = Number(feature.properties.hdg);
          var options = { units: 'kilometers' };
          // turf.point([Number(latlng.lng), Number(latlng.lat)]), Number(feature.properties.speed), Number(feature.properties.heading)
          var point2 = turf.destination(point, distance, bearing, 'kilometers');
          L.polyline([turfToLatLng(point), turfToLatLng(point2)], { color: 'green', interactive: false }).addTo(pointerLayer);
          var leaddistance = Number(feature.properties.Leaddistance) / 3000;
          var leadPoint = turf.destination(point, leaddistance, bearing, 'kilometers');
          L.polyline([turfToLatLng(point), turfToLatLng(leadPoint)], { color: 'yellow', interactive: false }).addTo(pointerLayer);
          /* remove a panel */
          sidebar.open('pointinfo');
          sidebar.getContainer().getElementsByClassName('pointinfo-content')[0].innerHTML
            = getHTML(feature.properties);
        });
        return aircraft;
      }
    }).addTo(aircraftLayer);
  });
}

function getHTML(properties) {
  var innerHTML = "<ul>";
  for (const [key, value] of Object.entries(properties)) {
    console.log(`${key}: ${value}`);
    innerHTML += `<li>${key}: ${value}</li>`
  }
  return innerHTML + "</ul>";
}


var filterValue = "";

exports.filterInput = function () {
  filterValue = document.getElementById('filter-edit').value;
  console.log(filterValue);
  setTimeout(() => {
    require('./backend').listFiles().then(files => {
      var innerHTML = files.filter(f => f.indexOf(filterValue) >= 0).map(f => `<A onclick="map_module.readFile('${f}')" href="#">${f}</A><BR>`).reduce((prev, curr) => prev + curr, "");
      //console.log(innerHTML);
      if (document.getElementsByClassName('files-content').length > 0) {
        document.getElementsByClassName('files-content')[0].innerHTML =
          innerHTML;
      }
    });
  }, 1);
}
