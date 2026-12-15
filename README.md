# Arena Fut Amigos

O Arena Fut Amigos organiza campeonatos de futebol de videogame em celulares e computadores. A primeira versão permitirá criar campeonatos, selecionar ou cadastrar times, registrar placares e acompanhar tabelas, grupos e chaves eliminatórias.

## Estado do projeto

A interface das Fases 4 e 5 está implementada em HTML, CSS e JavaScript sem framework. As migrações 001–004 habilitam dados, criação e ciclo administrativo; a migração 005 cadastra os 30 times e escudos fornecidos pelo responsável. A publicação também depende da configuração do Supabase. Nenhuma equipe ou escudo de demonstração é exibido.

## Arquitetura aprovada

- Front-end publicado no GitHub Pages.
- Supabase para dados e os serviços de backend necessários.
- Operação exclusiva em opções gratuitas.
- GitHub Pages não executa código de servidor.
- Nenhuma credencial secreta ou chave privada deve ser armazenada no frontend ou no repositório.

## Como trabalhar neste repositório

1. Leia [AGENTS.md](AGENTS.md) antes de alterar documentação ou código.
2. Consulte a especificação correspondente em `specs/<nome-da-mudanca>/spec.md`.
3. Não implemente ou conclua decisões humanas ainda pendentes.
4. Preserve dados temporários separados do catálogo definitivo.
5. Não adicione plano pago, cobrança ou conteúdo definitivo inventado.

## Especificação

Consulte [a especificação completa](specs/spec.md), organizada por seções funcionais, técnicas e pendências.

## Execução

O front-end aprovado nesta fase usa HTML, CSS e JavaScript sem framework.

Sirva o diretório pela raiz do repositório em um servidor estático local ou publique-o no GitHub Pages.
Não há etapa de build, transpilação ou servidor de aplicação.

### Configuração

- [supabase-config.js](supabase-config.js) contém a URL e a chave publicável do projeto conectado. O arquivo é carregado antes de [js/config.example.js](js/config.example.js), que compõe o contrato consumido pelo aplicativo.
- Somente use uma chave publicável (`sb_publishable_`) ou anon legada. Chaves `sb_secret_` e `service_role` são rejeitadas; nunca coloque chaves secretas no frontend ou no repositório.
- A aplicação reconhece `localhost` como desenvolvimento e hosts publicados como produção.
- Nunca coloque chave privada, service role key ou credencial secreta no frontend.
- A configuração de ambiente deve separar explicitamente desenvolvimento e produção.
- Dados temporários são permitidos apenas em desenvolvimento ou teste.
- As referências a CSS e JavaScript no `index.html` usam `?v=5` para invalidar caches da publicação anterior; incremente o valor ao publicar alterações nesses arquivos.

### Testes das regras

Os módulos de regras, acesso, apresentação e criação podem ser verificados com o runner nativo do Node:

```powershell
node --test tests/rules.test.js tests/access.test.js tests/presentation.test.js tests/championships.test.js tests/config.test.js tests/lifecycle.test.js
```

Não há framework externo ou etapa de build para esta fase.

### Dados e autenticação

As políticas de dados e a estrutura Supabase estão em [supabase/migrations/001_auth_data_policies.sql](supabase/migrations/001_auth_data_policies.sql).
O adaptador de login está em [js/auth.js](js/auth.js). A matriz de autorização de frontend está em [js/access.js](js/access.js).

Contas globais, tipos de imagem, tamanho máximo e credenciais devem ser fornecidos oficialmente. O repositório não contém esses valores.

Escudos ficam limitados a PNG e JPEG, com até 1 MB por arquivo. Convites de editores usam comparação exata após
remoção de espaços e conversão para minúsculas; revogação remove o acesso imediatamente.

### Testes de autenticação e acesso

```powershell
node --test tests/rules.test.js tests/access.test.js tests/presentation.test.js tests/lifecycle.test.js
```

### Interface (Fase 4)

- A página inicial, a navegação pública, o tema e a página Regras funcionam sem login.
- A preferência de tema é guardada localmente pelo navegador quando permitido.
- A criação autenticada usa as regras de [js/rules.js](js/rules.js) e salva campeonato, participantes, grupos e partidas em uma única chamada RPC.
- A migração adiciona dados de formato, participantes e partidas com leitura pública e escrita protegida.
- Para habilitar dados públicos, criação e ciclo administrativo, aplique as migrações 001 a 004 e configure o Supabase e o provedor Google no ambiente. Aplique também as migrações 005 e 006 para carregar o catálogo compartilhado de times.
- A conexão web carrega a chave publicável do arquivo [supabase-config.js](supabase-config.js); RLS continua sendo a autoridade de leitura e escrita.
- O catálogo reúne 37 times fornecidos pelo responsável, sem agrupamento por país ou divisão. As migrações 005 e 006 são idempotentes; os PNGs transparentes ficam em `assets/team-shields/`, publicados junto do frontend.
- Resultados existentes são mostrados nas visualizações públicas; a interface de registro/correção de placares depende da implementação administrativa correspondente.
- A migração 003 concede privilégios SQL de leitura às tabelas públicas sem conceder leitura de perfis, contas globais ou convites.

### Ciclo administrativo (Fase 5)

- Responsável e conta global podem remover campeonatos ativos; editor autorizado só pode remover campeonatos encerrados. O backend valida todas as ações.
- Encerrar solicita confirmação, atualiza o estado e abre o resumo neutro na impressão do navegador. A impressão também pode ser solicitada sob demanda; nenhuma cópia é armazenada no Supabase.
- O limite global é de dez campeonatos. Ao criar além do limite, o encerrado mais antigo por `updated_at` é removido automaticamente; se todos estiverem ativos, a criação é bloqueada.
- Reabrir altera o estado para em andamento, mas a interface de correção de resultados e a política de histórico continuam pendentes.
- A migração 004 foi aplicada no ambiente Supabase, conforme confirmação do responsável. Cada ambiente adicional deve ter sua própria aplicação e validação.

## Próximos dados externos

O responsável poderá fornecer posteriormente:

- times e escudos adicionais para o catálogo compartilhado;
- contas Google com acesso global;
- regras completas dos editores;
- credenciais e configurações necessárias à integração;
- nome e identidade visual oficial.
