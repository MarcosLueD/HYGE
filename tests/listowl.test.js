// v9.4 — coruja verificada na lista de jogadores do Roblox
// (src/50_v8/16_list_owl.lua). A lista é do Roblox e muda a cada
// atualização: aqui fica o que dá para garantir fora do jogo, numa árvore de
// instâncias de mentira: achar a SUA linha (e não a de alguém com o mesmo
// nome de exibição), nunca procurar fora da lista (o painel também mostra o
// seu nome), pôr a coruja logo depois do texto, pôr de novo quando o Roblox
// recria a linha, sair quando desliga e não insistir sem acesso.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { runLua, block } = require('./helpers/lua');
const { ROOT } = require('./helpers/project');

const SRC = fs.readFileSync(path.join(ROOT, 'src/50_v8/16_list_owl.lua'), 'utf8').replace(/\r\n/g, '\n');
const PURE = block('src/50_v8/16_list_owl.lua', '-- [listowl:begin]', '-- [listowl:end]');

// árvore de instâncias de mentira: Node(classe, nome, props, filhos)
const TREE = `
  V8 = {}
  function Node(class, name, props, kids)
    local n = props or {}
    n.ClassName, n.Name, n._kids = class, name, {}
    if n.Visible == nil then n.Visible = true end
    function n:IsA(c) return self.ClassName == c end
    function n:GetChildren() return self._kids end
    function n:GetDescendants()
      local out = {}
      local function walk(x)
        for _, k in ipairs(x._kids) do table.insert(out, k) walk(k) end
      end
      walk(self)
      return out
    end
    function n:FindFirstChild(name)
      for _, k in ipairs(self._kids) do if k.Name == name then return k end end
      return nil
    end
    function n:Destroy()   -- como no Roblox: os descendentes também saem
      for _, k in ipairs(self:GetDescendants()) do k.Parent = nil end
      self.Parent = nil
    end
    for _, k in ipairs(kids or {}) do table.insert(n._kids, k) k.Parent = n end
    return n
  end
  function Name(text, props)
    props = props or {}
    props.Text = text
    props.TextBounds = props.TextBounds or { X = 30, Y = 14 }
    props.TextXAlignment = props.TextXAlignment or { Name = "Left" }
    props.AbsoluteSize = props.AbsoluteSize or { X = 120, Y = 20 }
    props.ZIndex = props.ZIndex or 3
    return Node("TextLabel", props.name or "PlayerName", props)
  end
  -- uma linha como a do Roblox: p_<id> > ChildrenFrame > NameFrame > PlayerName
  function Row(id, text, props)
    return Node("Frame", "p_" .. id, {}, {
      Node("Frame", "ChildrenFrame", {}, { Node("Frame", "NameFrame", {}, {
        Node("ImageLabel", "PlayerIcon"), Name(text, props) }) }) })
  end
`;
const run = code => runLua([{ name: 'listowl.lua', code: TREE + PURE + '\n' + code }]);

test('nome: compara sem rich text, sem o glifo de verificado e sem espaço; nada parecido passa', () => {
  run(`
    local L = V8.ListOwl
    local names = L.Names("LueD", "LueD")
    assert(#names == 1, "nome repetido")
    assert(#L.Names("Marcos", "LueD") == 2 and #L.Names("", "LueD") == 1)
    for _, t in ipairs({ "LueD", " LueD ", "<b>LueD</b>", "LueD \\238\\128\\128", "LueD\\239\\163\\191" }) do
      assert(L.Match(t, names), "não reconheceu: " .. t)
    end
    for _, t in ipairs({ "LueD2", "@LueD", "lued", "xLueD", "", "LueD_" }) do
      assert(not L.Match(t, names), "reconheceu o que não é: " .. t)
    end
    assert(not L.Match(nil, names))
    -- letras de outras línguas continuam (só a área de uso privado sai)
    assert(L.Norm("Ana\\195\\169") == "Ana\\195\\169")
  `);
});

test('acha a SUA linha (p_<UserId>), mesmo com outro jogador de mesmo nome de exibição antes', () => {
  run(`
    local L = V8.ListOwl
    local list = Node("ScreenGui", "PlayerList", {}, { Node("ScrollingFrame", "List", {}, {
      Row(999, "LueD"),            -- outro jogador, mesmo nome de exibição, vem antes
      Row(123, "LueD"),
    }) })
    local l, how = L.Find(list, 123, { "LueD" })
    assert(l and how == "p_123", tostring(how))
    assert(l.Parent.Parent.Parent.Name == "p_123", "pegou a linha de outro")

    -- sem o p_: pelo texto, preferindo o rótulo "PlayerName" e o visível
    local hidden = Name("LueD", { name = "Hover", Visible = false })
    local shown = Name("LueD", { name = "Display" })
    local list2 = Node("ScreenGui", "PlayerList", {}, { hidden, shown })
    assert(L.Find(list2, 123, { "LueD" }) == shown, "pegou o rótulo escondido")
    local pn = Name("LueD")
    local list3 = Node("ScreenGui", "PlayerList", {}, { Name("LueD", { name = "Other" }), pn })
    assert(L.Find(list3, 123, { "LueD" }) == pn, "não preferiu o PlayerName")
    -- texto em TextButton também vale
    local btn = Node("TextButton", "NameBtn", { Text = "LueD" })
    assert(L.Find(Node("ScreenGui", "PlayerList", {}, { btn }), 1, { "LueD" }) == btn)

    -- não achou: nil + motivo
    local none, why = L.Find(Node("ScreenGui", "PlayerList", {}, { Row(5, "Outro") }), 123, { "LueD" })
    assert(none == nil and why == "nome não achado", tostring(why))
    none, why = L.Find(Node("ScreenGui", "PlayerList", {}, { Row(123, "Outro") }), 123, { "LueD" })
    assert(none == nil and why == "p_123 sem o nome", tostring(why))
  `);
});

test('procura só na lista do Roblox: nunca na interface do painel (que também mostra o seu nome)', () => {
  run(`
    local L = V8.ListOwl
    local pl = Node("ScreenGui", "PlayerList")
    local board = Node("ScreenGui", "NewLeaderboard")
    local inner = Node("Frame", "PlayerListMaster")
    local core = Node("CoreGui", "CoreGui", {}, {
      Node("ScreenGui", "HYGE_PANEL", {}, { Name("LueD") }),
      Node("ScreenGui", "TopBarApp"),
      pl, board,
      Node("ScreenGui", "RobloxGui", {}, { inner, Node("Frame", "Backpack") }),
    })
    local roots = L.Roots(core)
    assert(#roots == 3, "#roots = " .. #roots)
    assert(roots[1] == pl, "a PlayerList primeiro")
    local seen = {}
    for _, r in ipairs(roots) do seen[r.Name] = true end
    assert(seen.NewLeaderboard and seen.PlayerListMaster)
    assert(not seen.HYGE_PANEL and not seen.TopBarApp and not seen.Backpack)
    -- sem lista nenhuma: vazio (não sai procurando no resto)
    assert(#L.Roots(Node("CoreGui", "CoreGui", {}, { Node("ScreenGui", "HYGE_PANEL") })) == 0)
  `);
});

test('posição e tamanho: logo depois do texto, do tamanho da letra', () => {
  run(`
    local L = V8.ListOwl
    assert(L.Place("Left", 120, 30, 4) == 34)
    assert(L.Place(nil, 120, 30) == 34, "sem alinhamento = esquerda")
    assert(L.Place("Center", 120, 30, 4) == 79)
    assert(L.Place("Right", 120, 30, 4) == 124)
    assert(L.Size(14) == 18 and L.Size(16) == 20)
    assert(L.Size(2) == 14 and L.Size(60) == 26 and L.Size(nil) == 14, "fora dos limites")
  `);
});

// o módulo inteiro (o job), com o CoreGui de mentira
const RUNTIME = `
  LOGS = {}
  function Log(m, k) table.insert(LOGS, (k or "info") .. ": " .. m) end
  SET = {}
  Tabs = {}
  LocalPlayer = { DisplayName = "LueD", Name = "LueD", UserId = 123 }
  BIN = {}
  function Track(i) table.insert(BIN, i) return i end
  UDim2 = { new = function(a, b, c, d) return { a, b, c, d } end }
  Vector2 = { new = function(x, y) return { x, y } end }
  Enum = { ScaleType = { Fit = "Fit" } }
  Instance = { new = function(c) return Node(c, "") end }
  NOW = 0
  os.clock = function() return NOW end
  JOBS = {}
  V8.Job = function(i, f) table.insert(JOBS, { i, f }) end
  OWL = "rbxasset://hyge/HYGE/owl.png"
  V8.Brand = { OwlOnce = function() return OWL, OWL and "HYGE/owl.png" or "executor sem getcustomasset" end }
  LIST = Node("ScreenGui", "PlayerList", {}, { Row(999, "LueD"), Row(123, "LueD", { TextBounds = { X = 40, Y = 16 } }) })
  CORE = Node("CoreGui", "CoreGui", {}, { LIST })
  SERVICES.CoreGui = CORE
  function LabelOf(id)
    for _, d in ipairs(LIST:FindFirstChild("p_" .. id):GetDescendants()) do
      if d.Name == "PlayerName" then return d end
    end
  end
  function MyLabel() return LabelOf(123) end
  function OwlOf(label)
    for _, x in ipairs(BIN) do if x.Parent == label then return x end end
  end
`;
const runAll = code => runLua([{ name: '16_list_owl.lua', code: TREE + RUNTIME + SRC + '\n' + code }]);

test('no jogo: põe a coruja depois do seu nome, uma vez só, e de novo quando o Roblox recria a linha', () => {
  runAll(`
    local L = V8.ListOwl
    assert(SET.ListOwl == true, "não nasce ligada")
    assert(#JOBS == 1 and JOBS[1][1] == 1, "sem o job de 1 s")
    L.Tick()
    local lbl = MyLabel()
    assert(lbl.Name == "PlayerName" and lbl.Parent.Parent.Parent.Name == "p_123")
    local owl = OwlOf(lbl)
    assert(owl and owl.ClassName == "ImageLabel" and owl.Image == OWL, "sem coruja no seu nome")
    assert(owl.Name == "HYGE_Verified")
    assert(OwlOf(LabelOf(999)) == nil, "coruja no outro LueD")
    -- logo depois do texto (40 + 4), centrada na altura, do tamanho da letra
    assert(owl.Position[2] == 44 and owl.Position[3] == 0.5, "posição " .. tostring(owl.Position[2]))
    assert(owl.Size[2] == 20 and owl.Size[4] == 20)
    assert(owl.ZIndex == lbl.ZIndex + 1)
    assert(L.Status == "ao lado do seu nome")
    assert(Said(LOGS, "^ok: Coruja na lista"), "não avisou")

    -- ticks seguintes: não cria outra (só acompanha o texto)
    lbl.TextBounds = { X = 50, Y = 16 }
    NOW = 30
    L.Tick() L.Tick()
    assert(#BIN == 1, "criou " .. #BIN .. " corujas")
    assert(owl.Position[2] == 54, "não acompanhou o texto")

    -- o Roblox recria a linha (lista reordenada, jogador entrou...)
    local row = LIST:FindFirstChild("p_123")
    row:Destroy()
    table.remove(LIST._kids, 2)
    local fresh = Row(123, "LueD")
    table.insert(LIST._kids, fresh) fresh.Parent = LIST
    L.Tick()
    local again = OwlOf(MyLabel())
    assert(again and again ~= owl, "não pôs de novo na linha nova")
  `);
});

test('desligar tira a coruja; ligar põe de novo; sem nome na lista só avisa depois de 3 tentativas', () => {
  runAll(`
    local L = V8.ListOwl
    L.Tick()
    local owl = OwlOf(MyLabel())
    assert(owl)
    SET.ListOwl = false
    L.Tick()
    assert(owl.Parent == nil and L.Status == "desligada", "não tirou a coruja")
    SET.ListOwl = true
    NOW = 10
    L.Tick()
    assert(OwlOf(MyLabel()), "não voltou")

    -- a lista se desmonta (como no Roblox: Destroy) e volta sem o seu nome
    -- (ainda montando)
    for _, k in ipairs(LIST._kids) do k:Destroy() end
    LIST._kids = { Row(5, "Outro") }
    NOW = 20
    L.Tick()
    local before = #LOGS
    assert(L.Status:find("não achei"), L.Status)
    NOW = 26 L.Tick()
    assert(#LOGS == before, "avisou cedo demais")
    NOW = 32 L.Tick()
    assert(#LOGS == before + 1 and LOGS[#LOGS]:find("^warn:"), "não avisou na 3ª")
    NOW = 38 L.Tick()
    assert(#LOGS == before + 1, "repetiu o aviso")
    -- entre as tentativas não procura (a cada 5 s)
    local scans = 0
    local find = L.Find
    L.Find = function(...) scans = scans + 1 return find(...) end
    NOW = 39 L.Tick() L.Tick()
    assert(scans == 0, "procurou " .. scans .. "x antes dos 5 s")
  `);
});

test('sem acesso ao CoreGui (LocalScript/Studio) ou sem a coruja: não cria nada e não insiste', () => {
  runAll(`
    local L = V8.ListOwl
    -- sem a coruja: nada, e o motivo fica no status (a faixa já avisou no console)
    OWL = nil
    L.Tick()
    assert(#BIN == 0 and L.Status:find("sem a coruja"), L.Status)
    assert(#LOGS == 0, "avisou de novo o que a faixa já avisou")

    OWL = "rbxasset://x"
    CORE.FindFirstChild = function() error("The current thread cannot access 'CoreGui'") end
    NOW = 10
    L.Tick()
    assert(L.NoAccess and #BIN == 0 and L.Status:find("sem acesso"), L.Status)
    assert(#LOGS == 1 and LOGS[1]:find("^warn:"))
    local find, scans = L.Find, 0
    L.Find = function(...) scans = scans + 1 return find(...) end
    NOW = 100 L.Tick()
    assert(scans == 0 and #LOGS == 1, "insistiu sem acesso")
  `);
});

test('a escolha vai para a config e o cartão fica em Ajustes › Visual', () => {
  const keys = block('src/50_v8/03_persist.lua', 'local SET_KEYS = {', '}');
  assert.match(keys, /"ListOwl"/);
  const nav = fs.readFileSync(path.join(ROOT, 'src/50_v8/19_settings_nav.lua'), 'utf8');
  assert.match(nav, /\["coruja verificada"\]\s*=\s*\{ "visual", \d+ \}/);
  assert.match(SRC, /CreateCard\(Tabs\.Settings, "CORUJA VERIFICADA"/);
});
