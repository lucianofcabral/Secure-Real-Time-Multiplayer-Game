class Player {
  constructor({x, y, score, id}) {
    this.x = x;
    this.y = y;
    this.score = score;
    this.id = id;
  }

  movePlayer(dir, speed) {
    switch(dir) {
      case 'up':
        this.y -= speed;
        break;
      case 'down':
        this.y += speed;
        break;
      case 'left':
        this.x -= speed;
        break;
      case 'right':
        this.x += speed;
        break;
    }
  }

  collision(item) {
    // Simple collision detection - check if player and item occupy same position
    return this.x === item.x && this.y === item.y;
  }

  calculateRank(arr) {
    // Sort players by score in descending order
    const sortedPlayers = arr.sort((a, b) => b.score - a.score);
    
    // Find current player's rank
    let rank = 1;
    for (let i = 0; i < sortedPlayers.length; i++) {
      if (sortedPlayers[i].id === this.id) {
        rank = i + 1;
        break;
      }
    }
    
    return `Rank: ${rank}/${arr.length}`;
  }
}

export default Player;
