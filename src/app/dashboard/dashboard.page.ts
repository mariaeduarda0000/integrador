import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { Api } from '../api';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: false
})
export class DashboardPage implements OnInit {
  @ViewChild('graficoCanvas') graficoCanvas!: ElementRef;
  
  dados: any[] = [];
  ultimo: any = null;
  dataSelecionada = '';
  chart: any;

  constructor(private api: Api) {}

  ngOnInit() {
    this.carregarDados();
  }

  converterDataBRparaDate(dataBR: string): Date | null {
    try {
      const [data, hora] = dataBR.split(',');
      const [dia, mes, ano] = data.trim().split('/').map(Number);
      const [h, m, s] = hora.trim().split(':').map(Number);
      // Nota: o mês é 0-indexado no JavaScript Date (janeiro=0)
      return new Date(ano, mes - 1, dia, h, m, s); 
    } catch (e) {
      console.error("Erro ao converter data:", dataBR);
      return null;
    }
  }

  carregarDados() {
    this.api.getSensores().subscribe({
      next: (res) => {
        // AQUI ESTÁ A IMPRESSÃO NO CONSOLE!
        console.log("Dados brutos da API:", res); 
        
        this.dados = res.map((item: any) => ({
          ...item,
          // Agora, estamos usando item.PH para o valor, e o timestamp convertido
          timestampConvertido: this.converterDataBRparaDate(item.timestamp) 
        }));
        // O último elemento continua sendo o primeiro no array (assumindo que está ordenado do mais recente para o mais antigo)
        this.ultimo = this.dados[0]; 
        this.gerarGrafico();
      },
      error: (err) => {
        console.error("Erro ao carregar dados:", err);
      }
    });
  }

  filtrarPorData() {
    if (!this.dataSelecionada) return;
    
    this.api.getSensoresPorData(this.dataSelecionada).subscribe({
      next: (res) => {
        this.dados = res.map((item: any) => ({
          ...item,
          timestampConvertido: this.converterDataBRparaDate(item.timestamp)
        }));
        this.ultimo = this.dados[0];
        this.gerarGrafico();
      },
      error: (err) => {
        console.error("Erro ao filtrar dados:", err);
      }
    });
  }

  gerarGrafico() {
    if (this.chart) {
      this.chart.destroy();
    }

    const labels = this.dados.map(d => 
      d.timestampConvertido?.toLocaleTimeString('pt-BR', { 
        hour: '2-digit', 
        minute: '2-digit' 
      }) ?? ''
    );

    // Mapeando apenas o valor de PH para o gráfico
    const phValues = this.dados.map(d => d.PH); 

    // Cores Azul (PH) 
    const azulPrincipal = '#4a90e2';

    this.chart = new Chart(this.graficoCanvas.nativeElement, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'PH da Água', // Rótulo atualizado
            data: phValues,
            borderWidth: 3,
            tension: 0.4,
            borderColor: azulPrincipal, 
            backgroundColor: 'rgba(74, 144, 226, 0.15)',
            pointBackgroundColor: azulPrincipal,
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            fill: true
          }
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top',
            labels: {
              color: '#2d3748',
              font: {
                size: 13,
                weight: 600
              },
              padding: 15,
              usePointStyle: true,
              pointStyle: 'circle'
            }
          },
          tooltip: {
            backgroundColor: 'rgba(45, 55, 72, 0.95)',
            titleColor: '#fff',
            bodyColor: '#fff',
            padding: 12,
            cornerRadius: 8,
            displayColors: true,
            boxPadding: 6
          }
        },
        scales: {
          x: {
            grid: {
              display: false
            },
            ticks: {
              color: '#718096',
              font: {
                size: 11
              }
            }
          },
          y: {
            grid: {
              color: 'rgba(0, 0, 0, 0.05)'
            },
            ticks: {
              color: '#718096',
              font: {
                size: 11
              },
              padding: 8
            },
            border: {
              display: false
            }
          }
        },
        interaction: {
          intersect: false,
          mode: 'index'
        }
      },
    });
  }
}