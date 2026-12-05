--------------------------------------------------------------------------------
-- v9.4 — CORUJA VERIFICADA NA LISTA DE JOGADORES DO ROBLOX
-- A coruja do logo como selo de verificado logo depois do SEU nome na lista
-- de jogadores do Roblox (canto superior direito, a da tecla Tab).
-- Essa lista é do próprio Roblox (CoreGui): só o executor tem acesso, e o
-- painel só põe um ImageLabel dentro do texto do seu nome, sem mexer em mais
-- nada dela. É local: só quem roda o painel vê (cada jogador tem a sua lista).
-- A lista muda a cada atualização do Roblox, então não há caminho fixo: a
-- linha é achada pelo nome "p_<UserId>" (como o Roblox nomeia) ou, sem ela,
-- pelo texto com o seu nome. Não achou: não faz nada (o motivo fica em
-- Ajustes › Coruja verificada). O Roblox recria a linha quando a lista muda:
-- um job do scheduler (1 s) confere e põe de novo.
-- Tudo em V8.ListOwl: zero locais novos no chunk principal.
--------------------------------------------------------------------------------
-- [listowl:begin] (tests/listowl.test.js roda este bloco)
do
    V8.ListOwl = {}
    local L = V8.ListOwl

    -- texto como aparece -> como comparar: sem rich text, sem o glifo de
    -- verificado do Roblox (uso privado do Unicode, U+E000–U+F8FF) e sem
    -- espaço nas pontas
    L.Norm = function(s)
        if type(s) ~= "string" then return "" end
        s = s:gsub("<[^>]*>", "")
        s = s:gsub("\238[\128-\191][\128-\191]", ""):gsub("\239[\128-\163][\128-\191]", "")
        return (s:gsub("^%s+", ""):gsub("%s+$", ""))
    end

    -- nome de exibição e @usuário, sem repetir nem vazio
    L.Names = function(display, name)
        local out = {}
        for _, n in ipairs({ display or "", name or "" }) do
            if type(n) == "string" and n ~= "" and n ~= out[1] then table.insert(out, n) end
        end
        return out
    end

    L.Match = function(text, names)
        local t = L.Norm(text)
        if t == "" then return false end
        for _, n in ipairs(names) do
            if t == n then return true end
        end
        return false
    end

    -- o texto do nome dentro de scope: o que se chama "PlayerName" (o nome
    -- que o Roblox usa) ganha; depois o visível; depois qualquer um
    local function Label(scope, names)
        local vis, any
        for _, d in ipairs(scope:GetDescendants()) do
            if (d:IsA("TextLabel") or d:IsA("TextButton")) and L.Match(d.Text, names) then
                if d.Name == "PlayerName" then return d end
                if d.Visible ~= false then vis = vis or d end
                any = any or d
            end
        end
        return vis or any
    end

    -- onde procurar: a ScreenGui "PlayerList" do CoreGui e o que tiver
    -- "playerlist"/"leaderboard" no nome (no CoreGui e no RobloxGui). Nunca
    -- o CoreGui inteiro: a interface do painel pode morar lá, com seu nome.
    L.Roots = function(core)
        local out, seen = {}, {}
        local function Add(x)
            if x and not seen[x] then seen[x] = true table.insert(out, x) end
        end
        Add(core:FindFirstChild("PlayerList"))
        for _, holder in ipairs({ core, core:FindFirstChild("RobloxGui") }) do
            for _, c in ipairs(holder:GetChildren()) do
                local n = c.Name:lower()
                if n:find("playerlist", 1, true) or n:find("leaderboard", 1, true) then Add(c) end
            end
        end
        return out
    end

    -- o texto do seu nome na lista. Devolve (rótulo, como achou) ou
    -- (nil, motivo).
    L.Find = function(root, userId, names)
        if not root then return nil, "sem lista" end
        local key = "p_" .. tostring(userId)
        local entry
        for _, d in ipairs(root:GetDescendants()) do
            if d.Name == key then entry = d break end
        end
        if entry then
            local l = Label(entry, names)
            if l then return l, key end
        end
        local l = Label(root, names)
        if l then return l, "texto" end
        return nil, entry and (key .. " sem o nome") or "nome não achado"
    end

    -- x da coruja (a partir da esquerda do rótulo): logo depois do texto
    L.Place = function(align, labelW, boundsX, gap)
        gap = gap or 4
        if align == "Center" then return (labelW + boundsX) / 2 + gap end
        if align == "Right" then return labelW + gap end
        return boundsX + gap
    end

    -- tamanho da coruja pela altura do texto (a imagem tem folga em volta)
    L.Size = function(boundsY)
        return math.max(14, math.min(26, math.floor((boundsY or 0) * 1.25 + 0.5)))
    end
end
-- [listowl:end]

do
    local L = V8.ListOwl
    if SET.ListOwl == nil then SET.ListOwl = true end
    L.Status = "procurando"
    local owl, label
    local nextScan, misses, lastLog = 0, 0, nil

    local core
    pcall(function() core = game:GetService("CoreGui") end)

    -- kind: loga no console (uma vez por motivo)
    local function SetStatus(s, kind)
        L.Status = s
        if L.StatusLbl then L.StatusLbl.Text = "Agora: " .. s end
        if kind and lastLog ~= s then
            lastLog = s
            Log("Coruja na lista de jogadores: " .. s, kind)
        end
    end

    L.Clear = function()
        if owl then pcall(function() owl:Destroy() end) end
        owl, label = nil, nil
    end

    L.Fit = function()
        local b = label.TextBounds
        local s = L.Size(b.Y)
        local x = L.Place(label.TextXAlignment.Name, label.AbsoluteSize.X, b.X, 4)
        owl.Size = UDim2.new(0, s, 0, s)
        owl.Position = UDim2.new(0, math.floor(x + 0.5), 0.5, 0)
        owl.ZIndex = label.ZIndex + 1
    end

    L.Tick = function()
        if SET.ListOwl == false then
            if owl then L.Clear() end
            SetStatus("desligada")
            return
        end
        if L.NoAccess then return end
        -- ainda no lugar: só acompanha o texto (nome trocado, fonte carregada)
        if owl and label and owl.Parent == label and label.Parent then
            pcall(L.Fit)
            return
        end
        if owl then L.Clear() end   -- o Roblox recriou a linha
        if os.clock() < nextScan then return end
        nextScan = os.clock() + 5

        local img, why = nil, "módulo da marca ausente"
        if V8.Brand and V8.Brand.OwlOnce then img, why = V8.Brand.OwlOnce() end
        if not img then
            -- a faixa do Início já avisou o motivo no console
            SetStatus("sem a coruja (" .. tostring(why) .. ")")
            return
        end

        local okR, roots = pcall(L.Roots, core)
        if not okR then
            L.NoAccess = true
            SetStatus("sem acesso à lista do Roblox (só pelo executor)", "warn")
            return
        end
        local names = L.Names(LocalPlayer.DisplayName, LocalPlayer.Name)
        for _, r in ipairs(roots) do
            local ok, l = pcall(L.Find, r, LocalPlayer.UserId, names)
            if ok and l then
                local okP, o = pcall(function()
                    local x = Instance.new("ImageLabel")
                    x.Name = "HYGE_Verified"
                    x.AnchorPoint = Vector2.new(0, 0.5)
                    x.BackgroundTransparency = 1
                    x.Image = img
                    x.ScaleType = Enum.ScaleType.Fit
                    x.Parent = l
                    return x
                end)
                if not okP then
                    L.NoAccess = true
                    SetStatus("a lista do Roblox não aceitou a coruja: " .. tostring(o), "warn")
                    return
                end
                owl, label = Track(o), l
                pcall(L.Fit)
                misses = 0
                SetStatus("ao lado do seu nome", "ok")
                return
            end
        end
        -- entrando no jogo a lista pode ainda não ter montado: só avisa
        -- depois de 3 tentativas (15 s)
        misses = misses + 1
        SetStatus((#roots == 0)
            and "a lista do Roblox não está na tela (o jogo pode ter desligado)"
            or "não achei seu nome na lista do Roblox", misses >= 3 and "warn" or nil)
    end

    if Tabs.Settings then
        local card = CreateCard(Tabs.Settings, "CORUJA VERIFICADA", 10)
        CheckRow(card, "Coruja na lista de jogadores",
            "Depois do seu nome na lista do Roblox (canto direito). Só você vê: cada jogador tem a sua lista.",
            function() return SET.ListOwl ~= false end,
            function(v)
                SET.ListOwl = v and true or false
                L.NoAccess, nextScan, misses = nil, 0, 0
                pcall(L.Tick)
            end, 1)
        L.StatusLbl = SubLabel(card, "Agora: " .. L.Status, 2)
    end

    V8.Job(1, L.Tick)
end
