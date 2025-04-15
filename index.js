const express = require('express');
const app = express();
const port = 8282;

app.use(express.static('public'));

app.get('/api', (req, res) => {
  res.send('Hello Express!');
});

app.listen(port, () => {
  console.log(`Listening on http://localhost:${port}`);
});
