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
      return new Date(ano, mes - 1, dia, h, m, s);
    } catch (e) {
      console.error("Erro ao converter data:", dataBR);
      return null;
    }
  }

  carregarDados() {
    this.api.getSensores().subscribe((res) => {
      this.dados = res.map((item: any) => ({
        ...item,
        timestampConvertido: this.converterDataBRparaDate(item.timestamp)
      }));
      this.ultimo = this.dados[0];
      this.gerarGrafico();
    });
  }

  filtrarPorData() {
    if (!this.dataSelecionada) return;
    
    this.api.getSensoresPorData(this.dataSelecionada).subscribe((res) => {
      this.dados = res.map((item: any) => ({
        ...item,
        timestampConvertido: this.converterDataBRparaDate(item.timestamp)
      }));
      this.ultimo = this.dados[0];
      this.gerarGrafico();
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

    const alcalinidade = this.dados.map(d => d.alcalinidade);
    const residuos = this.dados.map(d => d.residuos);

    // Cores Azul (Alcalinidade) e Ciano/Verde (Resíduos)
    const azulPrincipal = '#4a90e2';
    const cianoSecundario = '#06b6d4';

    this.chart = new Chart(this.graficoCanvas.nativeElement, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Alcalinidade (ppm)',
            data: alcalinidade,
            borderWidth: 3,
            tension: 0.4,
            borderColor: azulPrincipal, // Novo azul
            backgroundColor: 'rgba(74, 144, 226, 0.15)',
            pointBackgroundColor: azulPrincipal,
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            fill: true
          },
          {
            label: 'Resíduos (mg/L)',
            data: residuos,
            borderWidth: 3,
            tension: 0.4,
            borderColor: cianoSecundario, // Novo ciano/verde
            backgroundColor: 'rgba(6, 182, 212, 0.15)',
            pointBackgroundColor: cianoSecundario,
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