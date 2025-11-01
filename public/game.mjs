import Player from './Player.mjs';
import Collectible from './Collectible.mjs';

const socket = io();
const canvas = document.getElementById('game-window');
const context = canvas.getContext('2d');

// Game variables
let currentPlayer = null;
let players = {};
let collectibles = [];
const moveSpeed = 5;

// Initialize game when connected
socket.on('init', (data) => {
  currentPlayer = new Player(data.player);
  players = {};
  
  // Create Player objects for all players
  Object.keys(data.players).forEach(id => {
    players[id] = new Player(data.players[id]);
  });
  
  // Create Collectible objects
  collectibles = data.collectibles.map(c => new Collectible(c));
  
  draw();
});

// Handle new player joining
socket.on('new-player', (playerData) => {
  players[playerData.id] = new Player(playerData);
});

// Handle player movement
socket.on('player-moved', (data) => {
  if (players[data.id]) {
    players[data.id].x = data.x;
    players[data.id].y = data.y;
  }
});

// Handle collectible collection
socket.on('collectible-collected', (data) => {
  if (players[data.playerId]) {
    players[data.playerId].score = data.newScore;
  }
  collectibles = [new Collectible(data.newCollectible)];
});

// Handle player disconnect
socket.on('player-disconnected', (playerId) => {
  delete players[playerId];
});

// Keyboard controls
const keys = {};

document.addEventListener('keydown', (e) => {
  keys[e.key] = true;
  handleMovement();
});

document.addEventListener('keyup', (e) => {
  keys[e.key] = false;
});

function handleMovement() {
  if (!currentPlayer) return;
  
  let direction = null;
  
  if (keys['w'] || keys['W'] || keys['ArrowUp']) {
    direction = 'up';
  } else if (keys['s'] || keys['S'] || keys['ArrowDown']) {
    direction = 'down';
  } else if (keys['a'] || keys['A'] || keys['ArrowLeft']) {
    direction = 'left';
  } else if (keys['d'] || keys['D'] || keys['ArrowRight']) {
    direction = 'right';
  }
  
  if (direction) {
    socket.emit('move-player', { direction, speed: moveSpeed });
  }
}

// Drawing functions
function draw() {
  // Clear canvas
  context.fillStyle = '#2a2a2a';
  context.fillRect(0, 0, canvas.width, canvas.height);
  
  // Draw all players
  Object.keys(players).forEach(id => {
    const player = players[id];
    
    // Draw player as a circle
    context.fillStyle = id === currentPlayer.id ? '#00ff00' : '#ff0000';
    context.beginPath();
    context.arc(player.x, player.y, 10, 0, 2 * Math.PI);
    context.fill();
    
    // Draw player ID and score
    context.fillStyle = '#ffffff';
    context.font = '12px Arial';
    context.fillText(`${id.substring(0, 6)}...`, player.x - 20, player.y - 15);
    context.fillText(`Score: ${player.score}`, player.x - 20, player.y + 25);
    
    // Draw rank if current player
    if (id === currentPlayer.id) {
      const rank = player.calculateRank(Object.values(players));
      context.fillText(rank, 10, 30);
    }
  });
  
  // Draw collectibles
  collectibles.forEach(collectible => {
    context.fillStyle = '#ffff00';
    context.beginPath();
    context.arc(collectible.x, collectible.y, 8, 0, 2 * Math.PI);
    context.fill();
    
    // Draw value
    context.fillStyle = '#000000';
    context.font = '10px Arial';
    context.fillText(collectible.value.toString(), collectible.x - 3, collectible.y + 3);
  });
  
  requestAnimationFrame(draw);
}

// Start the game loop
draw();
