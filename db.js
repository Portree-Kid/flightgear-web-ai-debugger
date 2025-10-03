const fs = require('fs');
const path = require('path');

const JsonDB = require('node-json-db').JsonDB;
const Config = require('node-json-db/dist/lib/JsonDBConfig').Config;

const dbWrite = new JsonDB(new Config("files", true, false, '/'));

exports.existsInDB = function(v) {
    return dbWrite.exists("/" + v)
}


exports.push  = function(dataPath, data) {
    dbWrite.push(dataPath, data);
}

exports.getData = function(dataPath) {
    return dbWrite.getData("/");
}

