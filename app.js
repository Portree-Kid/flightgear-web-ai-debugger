var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');

var indexRouter = require('./routes/index');
var tracksRouter = require('./routes/tracks');
var groundnetRouter = require('./routes/groundnet');

var app = express();

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', indexRouter);
app.use('/tracks', tracksRouter);
app.use('/groundnet', groundnetRouter);


process.on('uncaughtException', function (err) {
    console.log(err);
  });;


module.exports = app;
