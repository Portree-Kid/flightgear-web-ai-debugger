L.ParkingMarker = L.Marker.extend({
    update: function () {
      console.log("Marker");
      if (this._icon && this._icon.tagName === 'DIV' && this._map) {
        let size = this.options.icon.options.startFontSize * Math.pow(2, (this._map.getZoom() - this.options.icon.options.zoomBase));
        this._icon.style.fontSize = size + 'px';
        console.log(JSON.stringify(this._icon.firstChild));
        this._icon.style.width = (this._icon.firstChild.offsetWidth  + 5 ) + "px";
        this._icon.style.height = (this._icon.firstChild.offsetHeight + 5)+ "px";
        
        console.log("Marker Size " + size);
      }
      return L.Marker.prototype.update.call(this);
    }
  });
  L.parkingMarker = (latlng, options) => new L.ParkingMarker(latlng, options);