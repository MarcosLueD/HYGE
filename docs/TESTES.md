# HYGE v9.4 — roteiro de testes antes do lançamento

O `npm test` cobre o que dá para conferir fora do Roblox (build, gravação
segura, loader, troca de perfil, lógica do servidor, ponte do cliente com o
servidor, contabilidade de conexões). Este roteiro é o resto: o que só dá para
ver **dentro do Roblox**. Instalação do servidor: [`SERVIDOR.md`](SERVIDOR.md).

Marque cada linha só depois de ver o resultado com os próprios olhos. Se algo
falhar, copie o relatório de **Configurações › Sistema › Diagnóstico ›
COPIAR RELATÓRIO** e anote junto.

Antes de começar:

- [ ] `npm test` passou (todas as linhas com ✔)
- [ ] `npm run build` rodou e o `main.lua` **e** o `manifest.json` foram para o GitHub no mesmo commit

---

## 1. Servidor — Roblox Studio, *Test › Clients and Servers*

**Preparação:** um lugar de teste seu, com `HYGE_AdminServer.server.lua` em
ServerScriptService e `HYGE_AdminClient.client.lua` em
StarterPlayerScripts. Em `CONFIG.AdminIds` do servidor, coloque **só** o
UserId que vai ser o Player1 (no Studio os jogadores de teste têm UserIds
negativos: rode uma vez, veja no Output, `print(game.Players.Player1.UserId)`
na barra de comandos do servidor, e coloque esse número). Inicie com
**3 jogadores**. O painel roda no Player1 (LocalScript `HYGE_Panel` em
ServerStorage — item 16 —, um LocalScript de teste com o `main.lua` ou o
executor do Studio).

Para ver o registro: na barra de comandos do **servidor**,
`for _, e in ipairs(shared.HYGE_AUDIT) do print(e.ok, e.name, e.action, e.reason, e.count) end`

| # | Situação | Como fazer | Resultado esperado | ✓ |
|---|---|---|---|---|
| 1 | Admin autorizado | Player1: kick no Player3 pela aba Moderação | Player3 sai com o motivo filtrado; console do painel: `pedido enviado` e depois `[SERVIDOR] ✓ Kick: Player3`; registro: `true Player1 kick` | [ ] |
| 2 | Jogador comum | Player2, barra de comandos do **cliente** dele: `game.ReplicatedStorage.AdminKick:FireServer(<UserId do Player1>, "x")` | Nada acontece; Output do servidor: `RECUSADO Player2 ... não é admin`; registro: `false Player2 AdminKick não é admin` | [ ] |
| 3 | Jogador comum em todos os remotes | Repita o 2 com `AdminAnnounce:FireServer("oi")`, `AdminFling`, `AdminScale:FireServer(id, "giant")` | Tudo recusado, ninguém é afetado, nenhum anúncio aparece | [ ] |
| 4 | Alvo inexistente | Player1 (cliente): `game.ReplicatedStorage.AdminSit:FireServer(123)` | Console do painel: `jogador não está no servidor`; registro: `alvo inválido` | [ ] |
| 5 | Argumento inválido | Player1: `AdminScale:FireServer(<id Player2>, "huge")`, `AdminFreeze:FireServer(<id Player2>, "sim")` e `AdminSit:FireServer(<id Player2>, "extra")` | Recusados (`argumento inválido` / `argumentos a mais`); Player2 não muda | [ ] |
| 6 | Muitas requisições | Player1: anúncio duas vezes seguidas (menos de 5 s) | Só o primeiro aparece; painel: `espere ...s`; registro: `limite da ação` | [ ] |
| 7 | Limite por ação | Logo depois do 6, Player1 faz Sit no Player2 | Funciona (o limite do anúncio não bloqueia outra ação) | [ ] |
| 8 | Texto recusado pelo filtro | Player1: anúncio com uma palavra que o filtro do Roblox bloqueia inteira | **No Studio o filtro não filtra** (devolve o texto igual). Este item só vale num servidor publicado: a mensagem toda censurada **não** é enviada e o painel mostra `o filtro do Roblox bloqueou a mensagem` | [ ] |
| 9 | Mensagem privada | Player1: mensagem para o Player2 | Só o Player2 vê `[PRIVADO de Player1]`; Player3 não vê nada | [ ] |
| 10 | Cargo protegido | Coloque o UserId do Player2 em `AdminIds` também, reinicie; Player1 tenta kick no Player2 | Recusado: `Player2 tem cargo igual ou maior` | [ ] |
| 11 | Troll | Player1: Spin ON/OFF, Balloon ON (espere 20 s), Fling, Launch, Trip no Player3 | Cada um funciona; SPIN/BALLOON só mostram ON depois da confirmação; o balão desliga sozinho em 20 s e o botão volta a OFF | [ ] |
| 12 | Moderador (v9.2) | Tire o Player2 de `AdminIds`, ponha em `ModIds`, reinicie; painel no Player2 | Início › Servidor: `seu cargo: moderador · 5/13`; Kick/Freeze/Bring/privado funcionam; Fling/Anúncio mostram **(sem permissão)** e, chamados pela barra do cliente, o servidor recusa (`sem permissão`) | [ ] |
| 13 | Estado no painel (v9.2) | Player1: Início › Servidor | `HYGE 9.2 instalado · seu cargo: admin`; as 13 ações `[LIBERADA]`; cartões com **SERVIDOR** e **LOCAL** | [ ] |
| 14 | Sem o servidor (v9.2) | Desabilite o `HYGE_AdminServer` e rode de novo | Botões de servidor mostram **(sem servidor)**; clicar explica onde instalar; Bring não move ninguém, Freeze não congela, Anúncio não aparece no seu chat; Teleportar até continua (local) | [ ] |
| 15 | Limite geral (v9.2) | Player1 (cliente): `for i = 1, 40 do game.ReplicatedStorage.AdminSit:FireServer(<id Player2>) task.wait(0.3) end` | Os primeiros ~30 passam; depois, um aviso `muitos pedidos seguidos` e o resto recusado; 10 s parado volta | [ ] |
| 16 | Painel entregue (v9.2) | LocalScript `HYGE_Panel` com o `main.lua` em ServerStorage; `AdminIds = { -1 }` | O Player1 recebe o painel (PlayerGui › HYGE_PanelHost); Player2 e Player3 **não** recebem; registro: `true Player1 panel` | [ ] |
| 17 | Você mesmo (v9.2) | Player1 (cliente): `game.ReplicatedStorage.AdminKick:FireServer(<UserId do Player1>)` | Recusado: `não vale em você mesmo` | [ ] |

---

## 2. Testes gerais (Etapa 7)

| # | Teste | Como fazer | O que verificar | ✓ |
|---|---|---|---|---|
| 1 | Primeira abertura | Apague a pasta `HYGE/` do executor e rode o `loader.lua` | Abre sem erro; cartão de boas-vindas; Diagnóstico: Modules todos OK, 0 erros | [ ] |
| 2 | Internet desligada | Rode o loader uma vez online; desligue a internet (ou bloqueie o GitHub) e rode de novo | Abre; console: `abrindo a cópia local — manifesto: ...` | [ ] |
| 3 | Executor limitado | Rode num executor sem `writefile` ou sem `request` | Diagnóstico › Executor mostra o que falta (`NÃO`); Configuração em disco avisa que não salva; nada finge que funcionou | [ ] |
| 4 | Configuração corrompida | Com o painel fechado, abra `HYGE/config.json` e apague metade do texto. Rode de novo | O painel pergunta se quer recuperar do backup; SIM volta a config anterior; o estragado fica em `config.corrupt.json` | [ ] |
| 5 | Configuração vazia | Igual ao 4, mas deixe `config.json` com 0 bytes | Mesmo comportamento do 4 | [ ] |
| 6 | Perfis corrompidos | Estrague `HYGE/profiles.json` | Os perfis voltam sozinhos do backup; log: `recuperados do backup` | [ ] |
| 7 | Troca de perfil | Salve 2 perfis bem diferentes (tema, teclas, funções). Alterne com USAR | Tudo troca de uma vez; Freecam/Drone nunca ligam sozinhos; Diagnóstico › Config: `Último perfil: ... aplicado` | [ ] |
| 8 | Perfil inválido | Em `profiles.json`, troque uma velocidade por `-5` (ou `"scale": 999`) e recarregue | USAR esse perfil: `Perfil inválido — nada mudou`; o painel fica exatamente como estava | [ ] |
| 9 | Respawn | Ligue Fly, Noclip, ESP; morra 3 vezes | As funções voltam; Diagnóstico › Connections › Respawn mostra números **estáveis** (sem `cresce a cada respawn`) | [ ] |
| 10 | Fechar painel | Abra e feche o painel 20 vezes; depois DESCARREGAR PAINEL | Console: `[HYGE] Unload: CLEAN — ... 0 ativas; tarefas: ... 0 rodando`; nenhum `tarefa rodou depois do unload` nos segundos seguintes | [ ] |
| 11 | Unload registrado | Rode o painel de novo depois do 10 | Diagnóstico › Unload: `Último (...): CLEAN` | [ ] |
| 12 | Rodar duas vezes | Com o painel aberto, rode o script de novo (sem descarregar) | Fica só **um** painel; apertar a tecla do painel abre/fecha uma vez só; Fly não acelera em dobro | [ ] |
| 13 | Atualização | Publique um build novo; no painel aberto, Ajustes › Atualização › VERIFICAR e ATUALIZAR AGORA | Avisa a versão nova; atualiza sem sair do jogo; a config continua | [ ] |
| 14 | Atualização inválida | Publique um `manifest.json` com o `sha256` errado (ou um `main.lua` cortado) e rode o loader | Console: `download recusado: SHA-256 não confere` (ou `incompleto`); abre a versão anterior; `HYGE/main.lua` não muda | [ ] |
| 15 | Tela pequena | Janela do Roblox bem pequena e no celular | Dá para abrir, rolar e usar todas as seções; a janela não fica presa fora da tela (`center` resolve) | [ ] |
| 16 | Múltiplos jogadores | Item 1 deste roteiro inteiro | Servidor valida permissões | [ ] |
| 17 | Shift Lock | Num jogo que libera Shift Lock: aperte Shift andando e voando | O mouse não prende no centro; desligando a opção em Comportamento, o Shift Lock volta | [ ] |

---

## 3. Barras do HUD (v9.3)

O `npm test` confere as regras (conexão, geometria do dock recolhido); o
visual só dá para ver no jogo. Teste no PC **e** no celular (ou com a janela
do Roblox bem estreita).

| # | Teste | Como fazer | O que verificar | ✓ |
|---|---|---|---|---|
| 1 | Ilha | Abra qualquer jogo | Pílula de vidro índigo com borda rosa neon e brilho em volta (v9.4); a marca do triângulo, hora, FPS, ping + barrinhas e o sino, nessa ordem, com separadores; clicar abre/fecha o painel; o sino abre as notificações e o contador é uma bolinha vermelha no canto do sino | [ ] |
| 2 | Conexão | Observe a ilha com ping normal; depois simule lag (no Studio: *File › Studio Settings › Network › Incoming Replication Lag*) ou use uma conexão ruim | Até 150 ms: ping e barrinhas verdes; acima de 150 ms: menos barrinhas, em amarelo; acima de 280 ms: 1 barrinha, em vermelho | [ ] |
| 3 | Dock | Abra cada seção pelo dock | Pílula com o mesmo brilho da ilha; mesmos 8 ícones na mesma ordem, só ícones, com traços finos entre eles; a seção aberta fica rosa neon (v9.4) com um traço brilhante embaixo (entra com animação); clicar de novo fecha o painel | [ ] |
| 4 | Hover | Passe o mouse pelos ícones sem clicar | O nome aparece **acima** do ícone (também no ativo); os ícones **não** se mexem | [ ] |
| 5 | Recolher | Clique na alça de dois traços acima do dock | O dock desce suave e some por inteiro, brilho junto (nada fica aparecendo no rodapé); a alça desce e continua visível; passar o mouse acende os traços; clicar encolhe a alça um instante | [ ] |
| 6 | Trazer de volta | Clique na alça de novo; depois clique duas vezes bem rápido | O dock sobe para o lugar de sempre; com dois cliques rápidos ele termina **ou** aberto **ou** fechado, nunca parado no meio | [ ] |
| 7 | Estado salvo | Recolha o dock, rode o script de novo | Abre com o dock recolhido (a alça no rodapé) | [ ] |
| 8 | Não interfere | Com o dock recolhido: abra o painel pela ilha ou pela tecla, use o chat e os botões do jogo | A janela fica onde estava; nada do jogo é coberto; o HUD do spectate fica logo acima da alça | [ ] |
| 9 | Janela x alça | Painel aberto na posição de casa | A janela fica acima da alça (a alça não fica escondida atrás dela) | [ ] |
| 10 | Barra do Roblox | Canto superior esquerdo | Moldura de vidro atrás do botão do Roblox, menu, chat e microfone, sem cobrir nenhum deles; abrir o menu do Roblox (ele cresce) e a moldura acompanha; desligar em Configurações › Ilha no topo esconde a moldura | [ ] |
| 11 | Animações desligadas | Configurações › Aparência › Animações desligado | Tudo troca na hora (sem tween), inclusive recolher o dock | [ ] |
| 12 | Sidebar | Configurações › Navegação › dock desligado | Dock e alça somem; a sidebar volta; religando, o dock volta como estava (recolhido ou não) | [ ] |

---

## 4. Visual do logo (v9.4)

O `npm test` confere a geometria do triângulo, a troca do tema e o contraste
das cores; o desenho só dá para ver no jogo. Compare com a imagem do logo.

| # | Teste | Como fazer | O que verificar | ✓ |
|---|---|---|---|---|
| 1 | Tema novo | Rode com uma config da v9.3 que estava no Grafite | Abre no tema HYGE (azul-marinho + rosa) e o console diz "Tema novo da v9.4"; troque para o Grafite, rode de novo: continua no Grafite | [ ] |
| 2 | Janela | Abra o painel | Borda rosa com um brilho em volta que "respira" devagar; véu azulado no alto da janela; nada do brilho cobre o conteúdo | [ ] |
| 3 | Cabeçalho | Topo da janela (modo dock) | Triângulo neon com H à esquerda do título da seção; "HYGE" em degradê rosa → lilás à direita, com contorno escuro e brilho | [ ] |
| 4 | Triângulo | Olhe de perto a marca da ilha, do cabeçalho e da faixa do Início | Os três lados se encontram em cantos redondos (sem dente nem fresta); o miolo escuro não aparece em degraus fora do contorno | [ ] |
| 5 | Faixa do Início | Início › Painel | Fundo no azul do logo; "Olá, <nome>" à esquerda; à direita o triângulo com miolo escuro, "HYGE" por cima passando das bordas, a bolinha escura e o brilho branco; o triângulo brilha devagar | [ ] |
| 6 | Coruja | Rode pelo executor (sem mexer em nada) | A coruja aparece sentada no canto de baixo à esquerda do triângulo da faixa, com fundo transparente; existe `HYGE/owl.png` na pasta do executor. Se não aparecer, o console diz o motivo | [ ] |
| 6b | Coruja por ID | Suba `assets/owl.png` como Decal, cole em `CONFIG.MascotId`, rode no Studio (LocalScript) | A coruja aparece do mesmo jeito | [ ] |
| 6c | Coruja verificada | Início › Painel, card do jogador (embaixo da foto); depois Configurações › Navegação › dock desligado | Ao lado do seu nome, a coruja no lugar do check azul, centralizada com o texto e com os olhos visíveis; na janela larga, a coruja ao lado de "Welcome home, <nome>". Sem coruja (Studio sem `MascotId`): o check azul de antes | [ ] |
| 6d | Coruja na lista do Roblox | Rode pelo executor e olhe a lista de jogadores (canto direito, tecla Tab) | A coruja logo depois do seu nome, centrada na linha, do tamanho da letra; ninguém mais tem coruja (nem outro jogador com o mesmo nome de exibição); Ajustes › Coruja verificada diz "Agora: ao lado do seu nome" | [ ] |
| 6e | Lista recriada | Com a coruja na lista: alguém entra/sai, feche e abra a lista (Tab) | A coruja continua (ou volta em até 5 s) e não aparece duplicada | [ ] |
| 6f | Desligar | Ajustes › Coruja verificada › desligue; ligue de novo; depois descarregue o painel | Desligada some na hora; ligada volta; descarregado, a lista do Roblox fica sem coruja | [ ] |
| 7 | Detalhes | Personagem e Configurações | Switch ligado com brilho rosa; bolinha do slider com brilho e o preenchimento acendendo para a direita; botões com contorno rosa fino que acende no hover (texto escuro no hover); tracinho rosa antes de cada título de seção; sub-aba ativa com brilho | [ ] |
| 8 | Outros temas | Configurações › Aparência: troque por todos | Borda, brilho, marca, "HYGE", tracinhos e switches trocam de cor juntos; a faixa do Início usa a cor de botão do tema (o azul do logo só no HYGE) | [ ] |
| 9 | Animações desligadas | Configurações › Aparência › Animações desligado | O brilho para de respirar (fica parado) | [ ] |
| 10 | Novidades | Comando `novidades` | Cartão com borda neon e a marca ao lado do título; 6 itens da v9.4 | [ ] |
| 11 | Sidebar | Configurações › Navegação › dock desligado | A janela larga mantém a borda neon e o véu nos cantos certos; minimizar não deixa o véu nem o brilho sobrando para fora | [ ] |

---

## Limites conhecidos

- O lint de vazamento (`tools/leaks.js`) olha conexões em serviços,
  `LocalPlayer`, `Camera`, `workspace` e no personagem por `Char()/Hum()/Root()`.
  Conexão num objeto do personagem guardado numa variável local não é
  detectada; ela morre com o personagem no respawn.
- "Tarefas pendentes" conta `task.delay`/`task.defer` agendados que ainda não
  rodaram (inclusive toasts e animações curtas). O que importa no Unload é
  `rodando` = 0 e nenhum aviso `tarefa rodou depois do unload`.
- No Studio o filtro de texto não filtra; o item 8 do servidor só vale num
  servidor publicado.
- A moldura da barra do Roblox depende do `GuiService.TopbarInset` (onde os
  botões do Roblox terminam). As folgas foram calculadas, não medidas na
  tela: se ficar torta, ajuste `V8.Island.TB_MARGIN` (padrão 4 px) ou desligue
  a moldura. Os botões do Roblox em si não são alterados.
