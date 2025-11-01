require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const expect = require('chai');
const socket = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');

const fccTestingRoutes = require('./routes/fcctesting.js');
const runner = require('./test-runner.js');

const app = express();

// Configure security headers
app.use(helmet({
  contentSecurityPolicy: false, // Disable for development
  crossOriginEmbedderPolicy: false
}));

// Manually set cache-control headers as helmet.noCache is deprecated
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('X-Powered-By', 'PHP 7.4.3');
  res.setHeader('Surrogate-Control', 'no-store');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

app.use('/public', express.static(process.cwd() + '/public'));
app.use('/assets', express.static(process.cwd() + '/assets'));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

//For FCC testing purposes and enables user to connect from outside the hosting platform
app.use(cors({origin: '*'})); 

// Index page (static HTML)
app.route('/')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/index.html');
  }); 

//For FCC testing purposes
fccTestingRoutes(app);
    
// 404 Not Found Middleware
app.use(function(req, res, next) {
  res.status(404)
    .type('text')
    .send('Not Found');
});

const portNum = process.env.PORT || 3000;

// Set up server and tests
const server = app.listen(portNum, () => {
  console.log(`Listening on port ${portNum}`);
  if (process.env.NODE_ENV==='test') {
    console.log('Running Tests...');
    setTimeout(function () {
      try {
        runner.run();
      } catch (error) {
        console.log('Tests are not valid:');
        console.error(error);
      }
    }, 1500);
  }
});

// Socket.io setup
const io = socket(server);

// Game state
const gameState = {
  players: {},
  collectibles: []
};

// Generate a random collectible
function generateCollectible() {
  return {
    x: Math.floor(Math.random() * 600) + 20, // Keep within canvas bounds
    y: Math.floor(Math.random() * 440) + 20,
    value: Math.floor(Math.random() * 10) + 1,
    id: Date.now() + Math.random()
  };
}

// Initialize first collectible
gameState.collectibles.push(generateCollectible());

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // Create new player
  const newPlayer = {
    x: Math.floor(Math.random() * 600) + 20,
    y: Math.floor(Math.random() * 440) + 20,
    score: 0,
    id: socket.id
  };

  gameState.players[socket.id] = newPlayer;

  // Send current game state to new player
  socket.emit('init', {
    player: newPlayer,
    players: gameState.players,
    collectibles: gameState.collectibles
  });

  // Broadcast new player to other players
  socket.broadcast.emit('new-player', newPlayer);

  // Handle player movement
  socket.on('move-player', (data) => {
    const player = gameState.players[socket.id];
    if (player) {
      const { direction, speed } = data;
      
      // Update player position
      switch(direction) {
        case 'up':
          player.y = Math.max(0, player.y - speed);
          break;
        case 'down':
          player.y = Math.min(480, player.y + speed);
          break;
        case 'left':
          player.x = Math.max(0, player.x - speed);
          break;
        case 'right':
          player.x = Math.min(640, player.x + speed);
          break;
      }

      // Check for collisions with collectibles
      gameState.collectibles.forEach((collectible, index) => {
        const distance = Math.sqrt(
          Math.pow(player.x - collectible.x, 2) + 
          Math.pow(player.y - collectible.y, 2)
        );
        
        if (distance < 20) { // Collision threshold
          player.score += collectible.value;
          gameState.collectibles.splice(index, 1);
          
          // Generate new collectible
          gameState.collectibles.push(generateCollectible());
          
          io.emit('collectible-collected', {
            playerId: socket.id,
            newScore: player.score,
            newCollectible: gameState.collectibles[gameState.collectibles.length - 1]
          });
        }
      });

      // Broadcast updated player position
      io.emit('player-moved', {
        id: socket.id,
        x: player.x,
        y: player.y
      });
    }
  });

  // Handle player disconnect
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    delete gameState.players[socket.id];
    socket.broadcast.emit('player-disconnected', socket.id);
  });
});

module.exports = app; // For testing
