/* eslint-disable */
const fs = require('fs');
const path = require('path');
var xamel = require('xamel');
const { convert } = require('geo-coordinates-parser');
const parkingSpot = require('./ParkingSpot.js');
const runwayNode = require('./RunwayNode.js');
const holdNode = require('./HoldNode.js');
const TaxiLine = require('./TaxiLine.js');

const util = require('util');

var $ = require('jquery');

var featureLookup = {};

var frequencies = [];

function addFrequencies(type, value) {
    value.split(' ').forEach(frequencyValue => {
        if (value.length > 0) {
            var frequency = { type: type, value: frequencyValue };
            frequencies.push(frequency);
        }
    })
}

exports.addFeature = function (feature) {
    featureLookup[feature.id] = [];
}

function addGroundnet(xmlGroundnet, mymap) {
    try {
        var features = new Array();

        //        map.on("editable:vertex:new", function (event) {
        //            log.console("Add vertex " + event);
        //        });


        xamel.parse(xmlGroundnet, function (err, xml) {
            console.debug("parsed ");
            if (err !== null) {
                console.error("Error in " + xmlGroundnet);
                console.error(err);
                throw err;
            }
            // <frequencies>
            //   <AWOS>13135</AWOS>
            //   <GROUND>12175</GROUND>
            //   <TOWER>11870</TOWER>
            //   <APPROACH>12120</APPROACH>
            // </frequencies>

            frequencies = [];
            var approach = xml.find('groundnet/frequencies/APPROACH/text()').text();
            addFrequencies('APPROACH', approach);
            var awos = xml.find('groundnet/frequencies/AWOS/text()').text();
            addFrequencies('AWOS', awos);
            var clearance = xml.find('groundnet/frequencies/CLEARANCE/text()').text();
            addFrequencies('CLEARANCE', clearance);
            var departure = xml.find('groundnet/frequencies/DEPARTURE/text()').text();
            addFrequencies('DEPARTURE', departure);
            var ground = xml.find('groundnet/frequencies/GROUND/text()').text();
            addFrequencies('GROUND', ground);
            var tower = xml.find('groundnet/frequencies/TOWER/text()').text();
            addFrequencies('TOWER', tower);
            var unicom = xml.find('groundnet/frequencies/UNICOM/text()').text();
            addFrequencies('UNICOM', unicom);

            var parkingNodes = xml.find('groundnet/parkingList/Parking');
            console.debug("Parking Nodes length" + parkingNodes.length);

            var merged = new Array();

            var nodesLookup = {};
            featureLookup = [];


            parkingNodes.map(n => {
                var circle = parkingSpot(n, mymap);
                nodesLookup[n.attr('index')] = n;
                featureLookup[n.attr('index')] = new Array();
                featureLookup[n.attr('index')].push(circle);
                features.push(circle);
            }).sort();

            // Get all nodes into the lookup
            var taxiNodes = xml.find('groundnet/TaxiNodes/node');
            taxiNodes.map(n => {
                //attrs.lat
                //console.log(n.attr('lat') + " " + n.attr('lon'));
                try {
                    var latlon = convert(n.attr('lat') + " " + n.attr('lon'));
                } catch (error) {
                    console.warn(n.attr('lat') + " " + n.attr('lon'));
                    try {
                        convert(n.attr('lat') + " " + n.attr('lon'));
                    } catch (error) {

                    }
                }
                //console.log(latlon.decimalLatitude);

                mymap.minId = Math.min(mymap.minId, Number(n.attr('index')))
                mymap.maxId = Math.max(mymap.maxId, Number(n.attr('index')))
                console.debug(`Min Id : ${mymap.minId} Max Id : ${mymap.maxId} `);

                nodesLookup[n.attr('index')] = n;
                if (n.attr('isOnRunway') === '1') {
                    var rNode = runwayNode(n, mymap);
                    if (featureLookup[rNode.glueindex] === undefined) {
                        featureLookup[rNode.glueindex] = [];
                    }
                    featureLookup[rNode.glueindex].push(rNode);
                }
                if (n.attr('holdPointType') !== 'none' && n.attr('holdPointType') !== null) {
                    var hNode = holdNode(n, mymap);
                    if (featureLookup[hNode.glueindex] === undefined) {
                        featureLookup[hNode.glueindex] = [];
                    }
                    featureLookup[hNode.glueindex].push(hNode);
                }

                //store.default.dispatch('setNode', n)
            }).sort();


            var taxiArcs = xml.find('groundnet/TaxiWaySegments/arc');
            taxiArcs.map(n => {
                var beginNode = nodesLookup[n.attr('begin')];
                var endNode = nodesLookup[n.attr('end')];
                if (typeof beginNode !== 'undefined' && typeof endNode !== 'undefined') {
                    try {
                        var bidirectional = false;
                        if (typeof featureLookup[n.attr('begin')] !== 'undefined') {
                            featureLookup[n.attr('begin')].forEach(element => {
                                if (element instanceof L.Polyline && element.end === n.attr('begin') && element.begin === n.attr('end')) {
                                    element.bidirectional = true;
                                    element.options.attributes.direction = 'bi-directional'
                                    bidirectional = true;
                                    //element.updateStyle();
                                }
                            });
                        }
                        if (typeof featureLookup[n.attr('end')] !== 'undefined') {
                            featureLookup[n.attr('end')].forEach(element => {
                                if (element instanceof L.Polyline && element.end === n.attr('begin') && element.begin === n.attr('end')) {
                                    element.bidirectional = true;
                                    element.options.attributes.direction = 'bi-directional'
                                    bidirectional = true;
                                    //element.updateStyle();
                                }
                            });
                        }
                        if (!bidirectional) {
                            var beginlatlon = convert(beginNode.attr('lat') + " " + beginNode.attr('lon'));
                            var endlatlon = convert(endNode.attr('lat') + " " + endNode.attr('lon'));

                            var pane = 'route-pane';
                            if (n.attr('isPushBackRoute') === '1') {
                                pane = 'pushback-pane';
                            }

                            var polyline = new L.TaxiLine([[beginlatlon.decimalLatitude, beginlatlon.decimalLongitude], [endlatlon.decimalLatitude, endlatlon.decimalLongitude]],
                                { attributes: {} }
                            );

                            /*
                            polyline._latlngs[0].attributes = {};
                            $.each(beginNode.attrs, function (key, value) {
                                console.debug(key + "\t" + value);
    
                                if (isNaN(value))
                                    polyline._latlngs[0].attributes[key] = value;
                                else
                                    polyline._latlngs[0].attributes[key] = Number(value);
                            });
                            polyline._latlngs[1].attributes = {};
                            $.each(endNode.attrs, function (key, value) {
                                console.debug(key + "\t" + value);
    
                                if (isNaN(value))
                                    polyline._latlngs[1].attributes[key] = value;
                                else
                                    polyline._latlngs[1].attributes[key] = Number(value);
                            });
                            */
                            /*
                             $.each(n.attrs, function (key, value) {
                                 console.debug(key + "\t" + value);
 
                                 if (isNaN(value))
                                     polyline.options.attributes[key] = value;
                                 else
                                     polyline.options.attributes[key] = Number(value);
                             });
                             polyline.options.attributes.direction = 'forward'
                             */
                            //polyline.updateStyle();

                            polyline.begin = beginNode.attr('index');
                            polyline.end = endNode.attr('index');
                            polyline.feature = { properties: { searchTerm: 'Arc ' + beginNode.attr('index') + '-' + endNode.attr('index') } };

                            // polyline.enableEdit();

                            // polyline.on('dblclick', function (event) { L.DomEvent.stop; polyline.toggleEdit; });

                            if (featureLookup[n.attr('begin')] == undefined) {
                                featureLookup[n.attr('begin')] = [];
                            }
                            if (featureLookup[n.attr('end')] == undefined) {
                                featureLookup[n.attr('end')] = [];
                            }
                            featureLookup[n.attr('begin')].push(polyline);
                            featureLookup[n.attr('end')].push(polyline);
                            polyline.bindTooltip(n.attr('begin') + '->' + n.attr('end'));
                            polyline.addTo(mymap);
                            var geojsonMarkerOptions = {
                                radius: 2,
                                fillColor: '#eeff00',
                                color: "#000",
                                weight: 1,
                                opacity: 1,
                                fillOpacity: 0.8,
                            };

                            var marker = L.circleMarker([beginlatlon.decimalLatitude, beginlatlon.decimalLongitude], geojsonMarkerOptions);
                            marker.bindTooltip(n.attr('begin'));
                            marker.addTo(mymap);
                            var endMarker = L.circleMarker([endlatlon.decimalLatitude, endlatlon.decimalLongitude], geojsonMarkerOptions);
                            endMarker.bindTooltip(n.attr('end'));
                            endMarker.addTo(mymap);
                        }

                    } catch (error) {
                        console.warn(error);
                    }
                }
            }).sort();
        });
        //                  var jsonAirports = JSON.parse(geoJSON);
        //        return jsonAirports;
    } catch (error) {
        console.error(error);
    }
}

exports.readGroundnetXML = async function (icao, mymap) {

    await $.get("/groundnet/", "icao=" + icao, function (response) {
        console.log(response);
        data = response;
        addGroundnet(response, mymap);
    }).fail(function () {
        alert("Sorry could not proceed");
    });
};