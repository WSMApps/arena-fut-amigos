# Especificação do Arena Fut Amigos

## 1. Objetivo

Organizar campeonatos de futebol de videogame em celular e computador. Permitir criar campeonatos, selecionar ou cadastrar times, registrar placares e acompanhar classificações, grupos e chaves eliminatórias.

## 2. Decisões aprovadas

- O front-end será hospedado no GitHub Pages.
- O Supabase será usado para dados e os serviços de backend necessários.
- A solução deverá usar exclusivamente opções gratuitas.
- Não contratar planos pagos ou habilitar cobranças.
- Todo recurso, integração ou configuração deverá ser confirmado no nível gratuito antes da implementação.
- Se um requisito não puder ser gratuito, apresentar alternativa gratuita e registrar sua limitação.
- GitHub Pages não executará código de servidor.
- Configuração do Supabase deverá ser separada por ambiente.
- Nenhuma credencial secreta ou chave privada deve entrar no frontend ou no repositório.
- Toda chave acessível ao navegador será tratada como chave pública e protegida por políticas adequadas.
- Dados temporários de demonstração serão usados apenas em desenvolvimento ou teste e ficarão separados do catálogo definitivo.
- A lista inicial de 30 times e escudos foi fornecida pelo responsável; novos itens poderão ser adicionados. As contas globais foram fornecidas; as regras dos editores ainda dependem de fornecimento oficial.

## 3. Contas e autenticação

### Objetivo

Permitir login por e-mail e senha e controlar responsabilidades de visitante, responsável, editor e conta global.

### Requisitos

- O visitante consulta campeonatos e resultados sem conta.
- O usuário pode criar uma conta e entrar com e-mail e senha; a recuperação de senha usa link enviado ao e-mail.
- Criar, editar, excluir ou gerenciar exige autenticação conforme o papel autorizado.
- O criador inicial é responsável pelo campeonato.
- O responsável pode indicar editores por e-mail.
- A indicação não exige conta existente e fica pendente até autenticação compatível.
- Esta versão não envia convites automáticos por e-mail.
- As contas globais com acesso total são `wimesquit@gmail.com`, `ramonpo.alves@gmail.com` e `araujovagnerdos@gmail.com`.

### Matriz de acessos

| Ação | Visitante | Responsável | Editor | Conta global |
|---|---:|---:|---:|---:|
| Consultar campeonato | Sim | Sim | Sim | Sim |
| Criar campeonato | Não | Sim | Não aprovado | Sim |
| Editar campeonato próprio | Não | Sim | Apenas indicado | Sim |
| Encerrar/reabrir | Não | Sim | Sim | Sim |
| Registrar resultado | Não | Sim | Sim | Sim |
| Excluir o próprio campeonato | Não | Sim | Não definido | Sim |
| Indicar/remover editor do próprio campeonato | Não | Sim | Não definido | Sim |

### Fluxo

1. Visitante abre competição pública.
2. Usuário inicia ação protegida.
3. Sistema solicita e-mail e senha, oferecendo cadastro ou recuperação de senha.
4. Sistema valida a confirmação do endereço, identidade e papel.
5. Responsável informa o e-mail do editor.
6. Permissão fica pendente até a conta correspondente autenticar.

### Arquitetura e segurança

- Usar Supabase Auth com e-mail e senha, incluindo cadastro e recuperação de senha.
- Exigir confirmação de e-mail antes de liberar sessão, em especial para impedir que um endereço global não verificado obtenha acesso administrativo.
- Validar autorização no backend ou pelas políticas do banco.
- Provisionar as contas globais por e-mail normalizado na migração 007; a lista não é carregada no frontend.
- Usar identidade estável da conta, não apenas o nome exibido.
- Não armazenar credenciais no código-fonte ou no frontend.
- Exibir e-mail apenas em contextos administrativos necessários.

### Critérios de aceitação

- Visitante consulta conteúdo público sem sessão.
- Ação protegida sem sessão solicita login.
- Usuário consegue criar conta, entrar e solicitar redefinição de senha.
- Endereço não confirmado não recebe sessão autenticada.
- Criador autenticado se torna responsável.
- Conta não autorizada não gerencia campeonato alheio.
- Indicação pendente ativa apenas para identidade compatível.
- Conta não configurada não recebe acesso global.

### Testes

Testar usuário anônimo, cadastro, login, redefinição de senha, e-mail não confirmado, responsável, editor autorizado, editor não autorizado, conta global e conta normal tentando ações protegidas.

### Pendências

- Regras completas dos editores, inclusive excluir, remover editores e criar.
- Alias não é removido ou convertido automaticamente; a comparação usa o e-mail normalizado apenas em minúsculas e sem espaços.
- Remover editor revoga o acesso imediatamente.

## 4. Campeonatos e ciclo de vida

### Objetivo

Permitir criar, revisar, editar, encerrar, reabrir e remover campeonatos.

### Requisitos

- Criação exige nome obrigatório e permite descrição opcional.
- A data de criação é automática.
- O responsável cria e administra o próprio campeonato.
- O responsável pode encerrar manualmente.
- Campeonato encerrado fica somente para visualização.
- Responsável, editor autorizado e conta global podem reabrir para corrigir dados.
- Responsável e conta global podem remover campeonato ativo ou encerrado; editor autorizado só pode remover campeonato encerrado.
- Remoção apaga dados e times personalizados associados.
- Times do catálogo padrão permanecem.

### Fluxo de criação

1. Solicitar login, se necessário.
2. Informar nome e descrição.
3. Selecionar formato e regras.
4. Selecionar times.
5. Revisar.
6. Confirmar.
7. Gerar grupos ou confrontos.

### Fluxos administrativos

- Encerrar: confirmar, marcar encerrado e abrir a impressão do resumo, que também pode ser salva como PDF.
- Reabrir: confirmar e voltar a permitir correções conforme o papel.
- Remover: confirmar, apagar dados dependentes e times personalizados.
- O resumo pode ser impresso ou salvo como PDF sob demanda, sem armazenamento no Supabase e sem identidade visual definitiva.

### Segurança

- Validar autorização no servidor ou pelas políticas do banco.
- Usar estado persistido do campeonato para controlar edição e visualização.
- Não excluir time padrão ao remover campeonato.
- Não armazenar cópia permanente do PDF sem nova decisão.

### Critérios de aceitação

- Nome vazio impede criação.
- Data de criação é preenchida automaticamente.
- Usuário não autorizado não cria ou modifica campeonato alheio.
- Encerramento muda o estado e gera PDF conforme o mecanismo aprovado.
- Visitante não edita campeonato encerrado ou ativo.
- Reabertura de usuário autorizado permite correções válidas.
- Remoção apaga times personalizados associados e mantém times padrão.

### Testes

Testar criação completa, edição, encerramento, reabertura, remoção, autorização negada e integridade das dependências.

### Pendências

- Reabrir garante edição completa ou apenas correção?
- Correções mantêm histórico ou apenas estado atual?
- Estados além de em andamento e encerrado?
- Como corrigir placar já salvo e reconciliar chave/classificação?
- A interface para registrar e corrigir resultados será definida em fase posterior; nesta fase reabrir altera o estado e não cria esse formulário.

## 5. Formatos de competição

### Pontos corridos

- Mínimo de três times.
- Partida única ou ida e volta.
- Vitória vale 3, empate 1 e derrota 0.
- Desempate: vitórias, saldo, gols marcados e confronto direto.

### Fase de grupos

- Quatro grupos: mínimo de 12 times e três por grupo.
- Oito grupos: mínimo de 24 times e três por grupo.
- Cada grupo pode ter mais de três times.
- Dois melhores avançam.
- Sorteio aleatório e equilibrado antes da confirmação.
- Responsável ajusta distribuição manualmente antes da confirmação.
- Jogos em partida única ou ida e volta.
- Desempate usa os mesmos critérios dos pontos corridos.
- Com três ou mais empates persistentes, comparar somente os times empatados.
- Persistindo empate, o sistema realiza sorteio automático.

### Mata-mata

- Aceita dois times ou mais.
- Confronto único por rodada.
- Folgas automáticas em chave desequilibrada.
- Com classificação anterior, folgas priorizam melhor desempenho.
- Sem classificação anterior, folgas são sorteadas.
- Disputa pelo terceiro lugar.
- Empate é decidido no videogame por prorrogação e pênaltis.
- O site não simula prorrogação ou pênaltis.
- Placares da partida e pênaltis são separados.

### Cruzamentos híbridos

- A-D: A1 x B2, B1 x A2, C1 x D2, D1 x C2.
- A-H: mesmo padrão nos pares A-B, C-D, E-F e G-H.
- Não ocorre novo sorteio após os grupos.

### Fluxo

1. Selecionar formato.
2. Configurar número de grupos ou ida/volta, quando aplicável.
3. Selecionar times.
4. Gerar estrutura.
5. Confirmar ou ajustar grupos.
6. Registrar partidas e avançar classificados.

### Critérios de aceitação

- Pontos corridos gera todas as combinações válidas conforme ida ou volta.
- Grupos bloqueiam totais inferiores aos mínimos.
- Cada time aparece uma vez em um grupo válido após confirmação.
- Dois melhores avançam de cada grupo.
- Mata-mata gera folgas quando necessário.
- Disputa pelo terceiro lugar é apresentada.
- Híbrido respeita cruzamentos fixos.

### Testes

Cobrir mínimos, totais altos, potências de dois, chaves incompletas, empates múltiplos e todos os cruzamentos. Um cenário sintético de pontos corridos com 22 times verifica 21 rodadas, 231 partidas únicas e 21 partidas por time; não é dado publicado.

### Pendências

- Algoritmo ou seed do sorteio equilibrado.
- Critério detalhado do sorteio automático após empates persistentes.
- Como exibir chave de dois times e disputa pelo terceiro lugar.
- Como ordenar rodadas e grupos.

## 6. Times e escudos

### Requisitos

- Existe catálogo padrão reutilizável.
- O catálogo reúne os times e escudos fornecidos pelo responsável (37 até dezembro de 2026), sem agrupá-los por país ou divisão.
- Times padrão não são removidos com campeonatos.
- Times personalizados pertencem ao campeonato e são removidos junto dele.
- Na seleção é possível pesquisar, ver escolhidos e cadastrar personalizado.
- O escudo é otimizado para máximo de 256 x 256 pixels.
- Proporção e transparência são preservadas quando aplicável.

### Fluxo

1. Abrir seleção de times.
2. Pesquisar catálogo.
3. Selecionar ou remover times.
4. Cadastrar time personalizado, se permitido.
5. Carregar escudo.
6. Confirmar seleção.

### Arquitetura e segurança

- Separar entidades de catálogo e times personalizados.
- Manter referência estável aos times.
- Carregar a lista por migrações idempotentes e permitir inclusões posteriores fornecidas pelo responsável.
- Validar tipo, tamanho e conteúdo do upload.
- Impedir nomes de arquivos que permitam sobrescrita ou acesso indevido.
- Publicar escudos do catálogo padrão como assets estáticos no frontend e manter referências estáveis em `standard_teams`; escudos personalizados permanecem no Supabase Storage.
- Contrato mínimo de catálogo: identificador estável, nome, referência opcional ao escudo e estado ativo ou inativo.
- Contrato mínimo de escudo: referência ao time, nome original, conteúdo, formato e estado de processamento.

### Critérios de aceitação

- Pesquisa filtra por nome compatível.
- Time escolhido não fica indevidamente disponível como novo item.
- Todos os times fornecidos aparecem juntos e os escudos padrão correspondentes são exibidos na seleção.
- Time personalizado sem nome válido não é criado.
- Escudo otimizado não excede 256 x 256 pixels e não distorce a imagem.
- Remover campeonato elimina seus times personalizados.
- Remover campeonato preserva times padrão.

### Testes

Testar pesquisa, seleção, duplicidade, upload válido e inválido, transparência, limites, remoção de campeonato e isolamento do catálogo.

### Pendências

- Inclusões futuras de times e escudos no catálogo compartilhado.
- Formatos admitidos de imagem.
- Tamanho máximo do arquivo original.
- Cadastro só na seleção ou em outros momentos.
- Nomes e escudos podem ser editados após cadastro.

## 7. Resultados e classificação

### Requisitos

- Partida tem marcador realizado.
- Pode registrar placar da partida.
- Data é opcional.
- Em eliminatória, pergunta-se se houve pênaltis.
- Se houver pênaltis, registra placar separado.
- Vitória 3, empate 1, derrota 0.
- Colunas: pontos, jogos, vitórias, empates, derrotas, gols marcados, gols sofridos e saldo.
- Atualização ocorre após salvar resultado válido.

### Fluxo

1. Usuário autorizado abre partidas.
2. Seleciona partida.
3. Marca realizada.
4. Informa placar.
5. Em eliminatória, informa pênaltis quando aplicável.
6. Informa data opcional.
7. Salva.
8. Sistema atualiza classificação e chave.

### Arquitetura e segurança

- Validar placar e autorização antes da persistência.
- Centralizar cálculos em módulo testável.
- Aplicar transação ou reconciliação quando uma alteração afeta vários objetos.

### Critérios de aceitação

- Resultado válido altera pontos e estatísticas conforme o formato.
- Partida sem data permanece válida.
- Pênaltis aparecem separados na eliminatória.
- Partida sem pênaltis não salva placar adicional.
- Após salvar, classificação ou chave refletem o resultado.
- Placar inválido é rejeitado.

### Testes

Testar vitória, empate, derrota, placares altos, data ausente, pênaltis, correções e atualização de classificação/chave.

### Pendências

- Como corrigir resultado já salvo.
- Reconciliação obrigatória após correção.
- Histórico de alterações ou estado atual somente.
- Como desfazer resultado realizado por engano.

## 8. Resumo e visualizações

### Requisitos

- Página inicial separa campeonatos em andamento e encerrados.
- Em andamento são ordenados pelos atualizados mais recentemente.
- Encerrados vão do mais recente ao mais antigo.
- Cartão mostra nome, formato, situação e quantidade de times.
- Página do campeonato oferece resumo, partidas, classificação ou grupos e chave quando aplicável.
- Em pontos corridos, Classificação é a visualização inicial e a primeira aba.
- A classificação exibe o escudo junto ao nome quando disponível e mantém o nome quando não há escudo.
- A visualização Partidas agrupa confrontos por rodada e permite navegar horizontalmente entre rodadas.
- Confrontos sem resultado exibem os nomes dos times separados por “vs”.
- O menu de engrenagem no cabeçalho reúne impressão do resumo e ações administrativas permitidas ao usuário.
- No celular, abas podem ser roladas horizontalmente.
- Resumo mostra estado, formato, próximos jogos, resultados recentes, líder e campeão quando decidido.
- Pontos corridos mostra tabela.
- Grupos mostram tabelas separadas.
- Mata-mata mostra chave visual.
- Formato híbrido mostra grupos e chave.

### Fluxo

1. Visitante abre página inicial.
2. Consulta lista pública.
3. Abre campeonato.
4. Navega pelas visualizações disponíveis.
5. Consulta líder, próximos jogos, resultados ou campeão.

### Arquitetura

- Interface responsiva mobile-first.
- A interface usa tema claro fixo, com fundo neutro e controles verdes. As cores não definem nem antecipam a identidade visual oficial.
- Logos de competições fornecidos podem aparecer apenas como marca-d'água alinhada no topo das telas, sem representar competições disponíveis nem vínculo oficial.
- Dados públicos não exigem sessão.
- Evitar dependência de código servidor no GitHub Pages.

### Critérios de aceitação

- Campeonato em andamento aparece antes dos encerrados.
- Cartão contém nome, formato, situação e quantidade de times.
- Formato sem mata-mata não apresenta chave.
- Resumo destaca líder com classificação existente.
- Resumo destaca campeão após decisão.
- Em celular, visualizações continuam acessíveis sem perder conteúdo essencial.
- O título e as ações principais da página inicial permanecem claros em telas pequenas e grandes.
- Em pontos corridos, o campeonato abre na classificação e mantém Resumo acessível como aba.
- Em Partidas, cada rodada é distinguível e as próximas rodadas podem ser alcançadas por rolagem horizontal e teclado.
- O menu do cabeçalho oferece impressão e mantém ações administrativas identificadas por rótulos, somente conforme a autorização existente.

### Testes

Testar responsividade, largura pequena e desktop, dados vazios, próximos jogos, resultados recentes, líder e campeão.

### Pendências

- Campo exato que define atualizados mais recentemente.
- Ordenação de grupos e rodadas.
- Navegadores, sistemas operacionais e resoluções suportados.
- PWA ou instalação mobile como aplicação instalada.

## 9. PDF-resumo

### Requisitos

- Responsável, editor autorizado ou conta global gera conforme seu acesso.
- O arquivo inclui nome do torneio, times participantes e escudos, resultados, estatísticas e colocações.
- Inclui campeão e vice após decisão.
- Pode ser gerado sob demanda ou no encerramento conforme decisão aprovada.
- Não é obrigatório persistir cópia no Supabase.
- Reabrir para correção permite gerar PDF atualizado.

### Fluxo

1. Usuário autorizado encerra ou reabre campeonato.
2. Confirma a ação.
3. Solicita geração do resumo.
4. Sistema monta dados atuais.
5. Sistema disponibiliza o arquivo para download.

### Arquitetura e segurança

- Preferir geração no navegador.
- Qualquer serviço externo deverá operar gratuitamente e ter limites documentados.
- Validar autorização antes da geração.
- Não incluir dados pessoais não previstos.

### Critérios de aceitação

- PDF contém nome do torneio.
- PDF contém todos os times participantes disponíveis e seus escudos.
- PDF contém resultados e estatísticas disponíveis.
- PDF contém colocações, campeão e vice.
- Correções posteriores são refletidas em nova geração.

### Testes

Testar campeonato ativo, encerrado, reaberto, sem resultados, com mata-mata e com escudos transparentes.

### Comportamento aprovado

- A impressão usa modelo neutro, sem identidade visual definitiva.
- O navegador abre a impressão ao encerrar; o usuário pode salvar em PDF ou imprimir.
- Também é possível solicitar novamente a impressão a qualquer momento.
- Nenhuma cópia do PDF é armazenada no Supabase.

## 10. Limite de campeonatos

### Requisitos

- Máximo aprovado de dez campeonatos contando ativos e encerrados.
- Ao criar o 11º, remove o encerrado mais antigo, se houver.
- Se todos forem ativos, bloqueia a criação.
- Remoção automática apaga dados próprios e times personalizados.
- Times padrão permanecem.
- O limite é global, para o sistema inteiro.
- O mais antigo elegível é o encerrado com menor `updated_at`; `created_at` e `id` desempatarão.
- A remoção automática acontece na transação de criação e não pede confirmação adicional.

### Fluxo

1. Usuário inicia criação.
2. Sistema conta todos os campeonatos do sistema.
3. Com menos de dez, permite continuar.
4. Com dez e encerrado elegível, remove o mais antigo por `updated_at` e continua sem confirmação adicional.
5. Com dez ativos, bloqueia.

### Arquitetura

- Executar contagem e remoção de forma consistente na transação de criação.
- Evitar race condition entre duas criações concorrentes.

### Critérios de aceitação

- Nove campeonatos permitem criar o décimo.
- Dez ativos bloqueiam nova criação.
- Dez com encerrado elegível removem primeiro o encerrado mais antigo.
- Remoção automática exclui dependências personalizadas.
- Times padrão permanecem.

### Testes

Testar 9, 10 ativos, mistura ativo/encerrado e múltiplos encerrados em datas diferentes.

### Decisões aprovadas

- Nenhuma decisão de alcance, ordenação ou confirmação permanece pendente.

## 11. Página de regras

### Requisitos

- Página Regras está no menu principal e na navegação inferior mobile.
- Regras explica formatos, mínimos, sorteios, classificação, partidas, chaves e resultados.
- Regras não explica contas, permissões ou infraestrutura técnica.

### Fluxo

1. Visitante abre o site sem login.
2. Visitante abre a página Regras pelo menu principal ou navegação inferior.

### Critérios de aceitação

- Visitante lê Regras sem login.
- Conteúdo não inclui contas, permissões ou detalhes técnicos.

### Testes

Testar acesso público, navegação por teclado e acessibilidade dos links.

## 12. Arquitetura e integrações

### Requisitos

- Front-end hospedado no GitHub Pages.
- Supabase usado para dados e serviços necessários.
- Nenhum requisito depende de plano pago.
- Todo recurso deve ser confirmado no nível gratuito antes da implementação.
- GitHub Pages não executa servidor.
- PDF não precisa ser persistido no Supabase.
- Preparar importação posterior de catálogo, escudos, contas globais e regras editoriais.

### Arquitetura

- Interface estática responsiva em HTML, CSS e JavaScript sem framework.
- Supabase Auth para e-mail e senha.
- PostgreSQL ou recurso equivalente do Supabase para dados.
- Escudos do catálogo padrão em `assets/team-shields/`; escudos personalizados no Supabase Storage.
- PDF gerado no navegador por Print-to-PDF.
- Um projeto Supabase será usado com configuração separada por ambiente no front-end.
- Publicação no GitHub Pages pelo endereço deste repositório.

### Segurança

- Configuração por ambiente.
- Nenhuma chave privada no frontend ou repositório.
- Toda chave acessível ao navegador é pública e exige políticas adequadas.
- Limitar dados públicos aos dados necessários.
- Validar uploads e operações administrativas.

### Critérios de aceitação

- Aplicação estática é publicada no GitHub Pages.
- Integrações não exigem plano pago habilitado.
- Dados públicos consultam sem login.
- Operações protegidas negam usuário não autorizado.
- A migração 005 carrega de forma idempotente os 30 times fornecidos; os arquivos PNG estáticos são publicados com o frontend. Novos times continuam sujeitos a fornecimento pelo responsável.
- Contas reais só entram após configuração oficial.
- Dados temporários não são publicados como catálogo definitivo.

### Testes

Testar build estático, publicação, políticas públicas e privadas, autenticação, armazenamento e limites gratuitos.

### Pendências

- Domínio próprio permanece opcional; nesta fase usa-se o endereço Pages do repositório.
- Roteamento do GitHub Pages.
- Nome e identidade visual oficial.
- Processamento de imagem.
- Aplicar as migrações 001, 002 e 003 e configurar cada ambiente Supabase.
- Limites vigentes confirmados antes da configuração.
- Política de privacidade, retenção e exclusão de dados pessoais.
- Escudos admitidos: PNG e JPEG, tamanho máximo original de 1 MB.
- Identidades oficiais das contas globais e regras completas dos editores.

## 13. Testes e qualidade

### Requisitos

- Testes unitários para regras de competição.
- Testes de integração para dados, autenticação e arquivos.
- Testes ponta a ponta para fluxos críticos.
- Testes negativos de autorização.
- Testes mobile e desktop após alteração de interface.

### Cobertura mínima

- Pontos, jogos, vitórias, empates, derrotas e gols.
- Desempates e mini-classificação.
- Pontos corridos com ida e volta.
- Grupos de 12 e 24 times e totais maiores.
- Mata-mata equilibrado e desequilibrado.
- Cruzamentos A-D e A-H.
- Encerramento, reabertura e geração de PDF.
- Limite de dez campeonatos.
- Upload válido e inválido.
- Contas anônimas, responsáveis, editores e globais.

### Arquitetura de testes

- Regras de torneio em módulo determinístico.
- Dados temporários isolados de catálogo definitivo.
- Políticas de banco testadas diretamente.
- Interface testada em viewport móvel e desktop.
- Acessibilidade básica verificada em navegação, foco e leitura essencial.

### Critérios de aceitação

- Nenhum cálculo crítico diverge dos cenários conhecidos.
- Nenhuma ação protegida é permitida para papel não autorizado.
- Cenários extremos falham ou passam conforme critérios documentados.
- Alteração de interface não quebra navegação ou oculta ações essenciais.
- Build publicado corresponde à versão aprovada.

### Pendências

- Framework de testes.
- Navegadores e resoluções oficiais.
- Política de CI.
- Nível mínimo mensurável de acessibilidade e cobertura.
- Critérios de cobertura quantitativa.
