# Instalação e Atualização no iOS (Safari / iPhone e iPad)

Este guia mostra como ativar o **SIG Clean** no Safari do iOS usando o app gratuito **Userscripts** e criar um atalho no app **Atalhos (Shortcuts)** para baixar e atualizar o script com 1 toque (ou automaticamente).

URL direta do script:
```text
https://raw.githubusercontent.com/ArthurWillers/sigaa-clean-light/main/userscript/sigaa-clean.user.js
```

```mermaid
flowchart TD
    A[Instalar app 'Userscripts' na App Store] --> B[Abrir Userscripts e definir pasta padrão<br/>ex.: No Meu iPhone/Userscripts]
    B --> C[Ajustes > Apps > Safari > Extensões > Userscripts<br/>Ativar extensão e permitir no domínio do SIG]
    C --> D[Criar Atalho no app Atalhos / Shortcuts]
    D --> E[Ação: Obter Conteúdo de URL<br/>URL Raw do sigaa-clean.user.js]
    E --> F[Ação: Salvar Arquivo<br/>Perguntar Onde Salvar: Off<br/>Destino: pasta Userscripts<br/>Subcaminho: sigaa-clean.user.js<br/>Substituir se Existir: On]
    F --> G[Opcional: Adicionar à Tela de Início ou<br/>criar Automação por horário]
    G --> H[Pronto: Script ativo no Safari e atualizável com 1 toque]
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

3. Adicione a ação **Salvar Arquivo (Save File)** (usando o resultado de **Conteúdo de URL (Contents of URL)**) e toque na setinha para expandir as opções:
   - **Perguntar Onde Salvar (Ask Where to Save)**: **Desativado (Off)**
   - **Destino (Destination)**: toque em **Atalhos (Shortcuts)** e selecione exatamente a pasta `Userscripts` configurada no passo 1
   - **Subcaminho (Subpath)**: `sigaa-clean.user.js`
     > **Importante:** digite **apenas** `sigaa-clean.user.js` — **não** repita o nome da pasta `Userscripts/` aqui, senão o arquivo será salvo dentro de uma subpasta duplicada e não será carregado.
   - **Substituir se Existir (Overwrite If File Exists)**: **Ativado (On)**

4. *(Opcional)* Adicione **Mostrar Notificação (Show Notification)** no final com o texto `SIG Clean atualizado!`.
5. Execute o atalho uma vez tocando no botão **▶**.

---

## 4. Atualizar com 1 toque ou agendar automaticamente (Opcional)

- **Atualizar com 1 toque:** No menu do atalho (`⋯` ou ícone de compartilhar), toque em **Adicionar à Tela de Início (Add to Home Screen)**.
- **Atualização automática agendada:** No app **Atalhos (Shortcuts)**, abra a aba **Automação (Automation)** → **`+`** → **Horário do Dia (Time of Day)** (ex.: diariamente ou semanalmente) → escolha **Executar Imediatamente (Run Immediately)** → selecione o atalho **Atualizar SIG Clean**.

---

## 5. Testar no Safari

1. Abra `https://sig.iffarroupilha.edu.br/sigaa` no Safari e recarregue a página.
2. Toque no ícone de extensões na barra de endereço do Safari e confirme que **Userscripts** mostra **SIG Clean** ativo.

---

[← Voltar ao README](../README.md)
