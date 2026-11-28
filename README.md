# 🎮 Jogos no Navegador

Site de jogos simples feitos em HTML, CSS e JavaScript puro, sem instalação e sem servidor.

**Jogar:** https://raphaellvs32-boop.github.io/jogos/

## Jogos

| Jogo | Pasta | Controles |
|------|-------|-----------|
| Snake | `jogos/snake/` | Setas, WASD, botões na tela ou deslizar o dedo |
| Jogo da Memória | `jogos/memoria/` | Clique ou toque nas cartas |
| 2048 | `jogos/2048/` | Setas, WASD ou deslizar o dedo |
| Neon Blocos | `jogos/neon-blocos/` | Setas, X, Espaço, C, P · botões e gestos no celular |
| Zumbis do Espaço | `jogos/zumbis-do-espaco/` | WASD + mouse, 1/2/3, G, P · dois controles virtuais no celular (deitado) |
| Xadrez 3D | `jogos/xadrez/` | Toque/clique na peça e depois na casa · arraste para girar a câmera |
| Bilhar 3D | `jogos/bilhar/` | Arraste para mirar, barra de força, TACAR · setas, ↑↓ e Espaço no teclado |
| Cidade do Caos | `jogos/cidade-do-caos/` | WASD/setas, Espaço = freio de mão · botões na tela no celular |

O Xadrez usa a biblioteca [Three.js](https://threejs.org) (r149, licença MIT) para o 3D, e um motor próprio (`jogos/xadrez/motor.js`) para as regras e o computador.

Os recordes ficam salvos no próprio navegador (localStorage).

## Como adicionar um jogo novo

1. Criar a pasta `jogos/nome-do-jogo/` com um `index.html`.
2. Usar `../../style.css` para manter o visual padrão.
3. Adicionar um card em `index.html` (página inicial) apontando para a pasta.
