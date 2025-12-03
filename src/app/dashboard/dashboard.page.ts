import { Component, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { HttpClient } from '@angular/common/http'; 
import { Chart, registerables, ChartConfiguration } from 'chart.js';

Chart.register(...registerables);

interface RegistroAgua {
  id: number;
  PH: number;
  timestamp: string; 
  timestampConvertido: Date;
}

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: false 
})
export class DashboardPage implements OnInit, AfterViewInit {
  @ViewChild('graficoCanvas') private graficoCanvas!: ElementRef;
  
  private readonly API_URL = 'https://esp32-mongodb-idev3.onrender.com/api/leituras/Asquin'; 

  chart: any;
  dataSelecionada: string = ''; // Sempre no formato yyyy-MM-dd
  
  todosDados: RegistroAgua[] = [];
  dados: RegistroAgua[] = [];
  ultimo: RegistroAgua | null = null;

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.buscarDadosDaApi(); 
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.criarGrafico();
    }, 100);
  }

  buscarDadosDaApi() {
    console.log('Buscando dados da API...');
    
    this.http.get<any[]>(this.API_URL).subscribe({
      next: (resposta) => {
        console.log('Dados recebidos (Brutos):', resposta);

        this.todosDados = resposta.map(item => {
          let dataObj: Date;

          // CORREÇÃO CRÍTICA: Parser manual para formato "DD/MM/YYYY, HH:mm:ss"
          // Isso resolve o problema de datas inválidas em navegadores móveis/safari
          try {
            if (typeof item.timestamp === 'string' && item.timestamp.includes('/')) {
                // Divide "03/12/2025, 10:01:54" em partes
                const partesGlobal = item.timestamp.split(','); // ["03/12/2025", " 10:01:54"]
                const partesData = partesGlobal[0].trim().split('/'); // ["03", "12", "2025"]
                
                // Trata o horário se existir
                let hora = 0, minuto = 0, segundo = 0;
                if (partesGlobal.length > 1) {
                    const partesHora = partesGlobal[1].trim().split(':');
                    hora = parseInt(partesHora[0]) || 0;
                    minuto = parseInt(partesHora[1]) || 0;
                    segundo = parseInt(partesHora[2]) || 0;
                }

                // Cria a data: Ano, Mês (0-11), Dia, Hora, Min, Seg
                // Nota: Mês em JS começa em 0 (Janeiro), por isso subtraímos 1
                dataObj = new Date(
                    parseInt(partesData[2]), 
                    parseInt(partesData[1]) - 1, 
                    parseInt(partesData[0]),
                    hora, minuto, segundo
                );
            } else {
                // Tenta formato padrão se não tiver barra
                dataObj = new Date(item.timestamp);
            }
          } catch (e) {
            console.warn('Erro ao converter data:', item.timestamp);
            dataObj = new Date(); // Fallback para agora
          }
          
          // Verificação final de segurança
          if (isNaN(dataObj.getTime())) {
             dataObj = new Date(); 
          }

          return {
            id: item.id || 0,
            PH: Number(item.PH),
            timestamp: item.timestamp,
            timestampConvertido: dataObj
          };
        });

        // Ordena do mais recente para o mais antigo
        this.todosDados.sort((a, b) => b.timestampConvertido.getTime() - a.timestampConvertido.getTime());

        this.inicializarVisualizacao();
      },
      error: (erro) => {
        console.error('Erro ao buscar dados:', erro);
      }
    });
  }

  // Função auxiliar para garantir formato yyyy-MM-dd (compatível com input date)
  private formatarDataParaInput(data: Date): string {
    const ano = data.getFullYear();
    // getMonth() retorna 0-11, então somamos +1 e garantimos 2 dígitos com padStart
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }

  inicializarVisualizacao() {
    if (this.todosDados.length > 0) {
       // Pega a data do registro mais recente e converte para string correta
       const dataMaisRecente = this.todosDados[0].timestampConvertido;
       this.dataSelecionada = this.formatarDataParaInput(dataMaisRecente);
       console.log('Data inicial selecionada:', this.dataSelecionada);
    } else {
       this.dataSelecionada = this.formatarDataParaInput(new Date());
    }
    
    this.filtrarPorData();
  }

  // NOVA FUNÇÃO: Permite navegar entre dias (Ex: alterarData(-1) volta um dia)
  alterarData(dias: number) {
    if (!this.dataSelecionada) return;

    const partes = this.dataSelecionada.split('-');
    // Cria data em hora local para evitar problemas de fuso
    const dataAtual = new Date(
      parseInt(partes[0]), 
      parseInt(partes[1]) - 1, 
      parseInt(partes[2])
    );

    // Adiciona ou subtrai dias
    dataAtual.setDate(dataAtual.getDate() + dias);
    
    // Atualiza a seleção e re-filtra
    this.dataSelecionada = this.formatarDataParaInput(dataAtual);
    this.filtrarPorData();
  }

  filtrarPorData() {
    console.log('Filtrando por data (YYYY-MM-DD):', this.dataSelecionada);

    if (!this.dataSelecionada) {
      this.dados = [...this.todosDados];
    } else {
      this.dados = this.todosDados.filter(item => {
        // Converte a data do item para o mesmo formato do input para comparar apenas o dia
        const dataItemString = this.formatarDataParaInput(item.timestampConvertido);
        return dataItemString === this.dataSelecionada;
      });
    }

    // Atualiza o card de destaque
    this.ultimo = this.dados.length > 0 ? this.dados[0] : null;

    if (this.chart) {
      this.atualizarGrafico();
    }
  }

  criarGrafico() {
    if (!this.graficoCanvas) return;

    const ctx = this.graficoCanvas.nativeElement.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(59, 130, 246, 0.5)');
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

    const config: ChartConfiguration = {
      type: 'line',
      data: {
        labels: [],
        datasets: [{
          label: 'Nível de PH',
          data: [],
          borderColor: '#3b82f6',
          backgroundColor: gradient,
          borderWidth: 3,
          pointBackgroundColor: '#fff',
          pointBorderColor: '#2563eb',
          pointRadius: 4,
          pointHoverRadius: 6,
          fill: true,
          tension: 0.4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1e293b',
            titleColor: '#fff',
            bodyColor: '#cbd5e1',
            padding: 10,
            cornerRadius: 8,
            displayColors: false
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#64748b', font: { size: 10 } }
          },
          y: {
            beginAtZero: false,
            suggestedMin: 5,
            suggestedMax: 10,
            grid: { color: '#f1f5f9', borderDash: [5, 5] } as any,
            ticks: { color: '#64748b' }
          }
        }
      }
    };

    this.chart = new Chart(ctx, config);
    // Tenta atualizar se já tiver dados
    if (this.dados.length > 0) {
      this.atualizarGrafico();
    }
  }

  atualizarGrafico() {
    // Inverte para cronológico (esquerda antigo -> direita novo)
    const dadosCronologicos = [...this.dados].reverse();

    const labels = dadosCronologicos.map(d => {
      return d.timestampConvertido.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    });

    const valores = dadosCronologicos.map(d => d.PH);

    this.chart.data.labels = labels;
    this.chart.data.datasets[0].data = valores;
    this.chart.update();
  }
}