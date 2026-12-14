# Arena Fut Amigos

O Arena Fut Amigos organiza campeonatos de futebol de videogame em celulares e computadores. A primeira versão permitirá criar campeonatos, selecionar ou cadastrar times, registrar placares e acompanhar tabelas, grupos e chaves eliminatórias.

## Estado do projeto

A documentação está organizada para orientar uma implementação sem código legado. O projeto ainda não possui implementação de produto definida no repositório.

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

- Copie o contrato de [js/config.example.js](js/config.example.js) para uma configuração ativa fornecida pelo responsável.
- Configure a URL pública e a chave pública anônima do Supabase somente após os dados oficiais serem fornecidos.
- Nunca coloque chave privada, service role key ou credencial secreta no frontend.
- A configuração de ambiente deve separar explicitamente desenvolvimento e produção.
- Dados temporários são permitidos apenas em desenvolvimento ou teste.

## Próximos dados externos

O responsável fornecerá posteriormente:

- catálogo definitivo e escudos;
- contas Google com acesso global;
- regras completas dos editores;
- credenciais e configurações necessárias à integração;
- nome e identidade visual oficial.
4. Configurar autenticação, banco de dados e armazenamento.
5. Implementar as especificações em ordem incremental.
