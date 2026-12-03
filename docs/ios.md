# Instalação e Atualização no iOS (Safari / iPhone e iPad)

Este guia mostra como ativar o **SIG Clean** no Safari do iOS usando o app gratuito **Userscripts** e criar um atalho no app **Atalhos (Shortcuts)** para baixar e atualizar o script com 1 toque (ou automaticamente).

URL direta do script:
```text
https://raw.githubusercontent.com/ArthurWillers/sigaa-clean-light/main/userscript/sigaa-clean.user.js
```

---

## 1. Instalar o gerenciador Userscripts

1. Baixe o app gratuito e open source **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)** na App Store.
2. Abra o app **Userscripts** e defina/confirme a pasta onde os scripts serão salvos (por exemplo: `No Meu iPhone/Userscripts` (`On My iPhone/Userscripts`) ou `iCloud Drive/Userscripts`).

---

## 2. Ativar a extensão no Safari

1. Abra os **Ajustes (Settings)** do iPhone/iPad.
2. Vá em **Apps > Safari > Extensões (Extensions) > Userscripts**.
3. Ative a opção **Permitir Extensão (Allow Extension)**.
4. Em **Permissões (Permissions)**, libere o acesso para `sig.iffarroupilha.edu.br` (ou **Todos os Sites (All Websites)** → **Permitir (Allow)**).

---

## 3. Criar atalho de download e atualização automática (Atalhos / Shortcuts)

Como o app **Userscripts** no iOS lê arquivos locais `.user.js`, o jeito mais prático de instalar e manter o script atualizado é criar um atalho no app **Atalhos (Shortcuts)** do próprio iOS.

1. Abra o app **Atalhos (Shortcuts)** e toque em **`+`** para criar um novo atalho (ex.: `Atualizar SIG Clean`).

### Passo opcional (evitar cache do GitHub)
O `raw.githubusercontent.com` costuma manter cache por cerca de 5 minutos. Para sempre puxar a versão mais recente na hora:
- Adicione a ação **Data (Date)** (mantendo **Data Atual (Current Date)**).
- Adicione a ação **Formatar Data (Format Date)** usando a variável **Data (Date)** anterior, formato de data **Personalizado (Custom)** com a string `yyyyMMddHHmmss`.
- Na ação seguinte, anexe `?t=` seguido da variável **Data Formatada (Formatted Date)** ao final da URL.

### Passos obrigatórios
2. Adicione a ação **Obter Conteúdo de URL (Get Contents of URL)** apontando para:
   ```text
   https://raw.githubusercontent.com/ArthurWillers/sigaa-clean-light/main/userscript/sigaa-clean.user.js
   ```
   *(Com o anti-cache opcional: `https://raw.githubusercontent.com/ArthurWillers/sigaa-clean-light/main/userscript/sigaa-clean.user.js?t=[Data Formatada]`)*

3. Adicione a ação **Definir Nome (Set Name)** *(passo obrigatório)*:
   - **Entrada**: `Conteúdo de URL (Contents of URL)`
   - **Nome**: `sigaa-clean.user.js`
   - Toque na setinha (`>`) para expandir e **ative** a opção **Não Incluir Extensão de Arquivo (Don't Include File Extension)**.
     > Isso impede o iOS de remover o `.js` ou adicionar `.txt` ao salvar (sem isso, o app **Userscripts** não reconhece o script).

4. Adicione a ação **Salvar Arquivo (Save File)** e expanda as opções:
   > **Atenção na entrada:** garanta que o bloco esteja salvando **Item Renomeado (Renamed Item)** (saída do bloco `Set Name` anterior) e **não** `Contents of URL`.
   - **Perguntar Onde Salvar (Ask Where to Save)**: **Desativado (Off)**
   - **Destino (Destination)**: toque em **Atalhos (Shortcuts)** e selecione exatamente a pasta `Userscripts` configurada no passo 1
   - **Subcaminho (Subpath)**: **deixar em branco** *(como o nome completo já foi definido no bloco `Definir Nome (Set Name)`, não preencha nada aqui)*
   - **Substituir se Existir (Overwrite If File Exists)**: **Ativado (On)**

5. *(Opcional)* Adicione **Mostrar Notificação (Show Notification)** no final com o texto `SIG Clean atualizado!`.
6. Execute o atalho uma vez tocando no botão **▶**.

---

## 4. Atualizar com 1 toque ou agendar automaticamente (Opcional)

- **Atualizar com 1 toque:** No menu do atalho (`⋯` ou ícone de compartilhar), toque em **Adicionar à Tela de Início (Add to Home Screen)**.
- **Atualização automática agendada:** No app **Atalhos (Shortcuts)**, abra a aba **Automação (Automation)** → **`+`** → **Horário do Dia (Time of Day)** (ex.: diariamente ou semanalmente) → escolha **Executar Imediatamente (Run Immediately)** → selecione o atalho **Atualizar SIG Clean**.

---

## 5. Testar no Safari

1. Abra `https://sig.iffarroupilha.edu.br/sigaa/?modo=classico` no Safari e recarregue a página.
2. Toque no ícone de extensões na barra de endereço do Safari e confirme que **Userscripts** mostra **SIG Clean** ativo.

---

## 6. Como colocar o SIGAA na Tela de Início sem cair no Modo Mobile

Se você usar o **Adicionar à Tela de Início (Add to Home Screen)** direto pelo Safari, o iOS abre o site em um modo isolado **sem carregar extensões** (desativando o Userscripts) e o servidor do SIGAA redireciona o iPhone para o **Modo Mobile** antigo.

Para abrir o SIGAA pela Tela de Início **já no Safari, com o SIG Clean ativo e no Modo Clássico**:

1. Abra o app **Atalhos (Shortcuts)** e toque em **`+`**.
2. Adicione a ação **Abrir URLs (Open URLs)** com o endereço:
   ```text
   https://sig.iffarroupilha.edu.br/sigaa/?modo=classico
   ```
3. Toque no nome/seta do atalho → **Adicionar à Tela de Início (Add to Home Screen)** (você pode até colocar o nome `SIGAA` e escolher um ícone/cor).

> Sempre que tocar nesse ícone na Tela de Início, ele abrirá direto no **Safari** com a extensão ativa e forçando o layout clássico.

---

[← Voltar ao README](../README.md)
