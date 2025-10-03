L.TaxiLine = L.Polyline.extend(
    {
        

        // A property with initial value = 42
        myDemoProperty: 42,   
    
        // A method 
        myDemoMethod: function() { return this.myDemoProperty; }
        
    }
);

var taxiArc = function (n, layerGroup) {
    var latlon = convert(n.attr('lat') + " " + n.attr('lon'));
    var taxiArc = new L.TaxiLine([latlon.decimalLatitude, latlon.decimalLongitude], { icon: icon, attributes: {} });

    $.each( n.attrs, function( key, value ) {
        if(isNaN(value))
          taxiArc.options.attributes[ key ] = value;
        else
        taxiArc.options.attributes[ key ] = Number( value);
    });

    taxiArc.addTo(layerGroup);
    taxiArc.addListeners();
    return taxiArc;
}

module.exports = taxiArc;