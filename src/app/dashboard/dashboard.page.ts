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

  carregarDados() {
    this.api.getSensores().subscribe((res) => {
      this.dados = res;
      this.ultimo = this.dados[0];
      this.gerarGrafico();
    });
  }

  filtrarPorData() {
    if (!this.dataSelecionada) return;

    this.api.getSensoresPorData(this.dataSelecionada).subscribe((res) => {
      this.dados = res;
      this.ultimo = this.dados[0];
      this.gerarGrafico();
    });
  }

  gerarGrafico() {
    if (this.chart) this.chart.destroy();

    const labels = this.dados.map(d =>
      new Date(d.timestamp).toLocaleTimeString()
    );

    const alcalinidade = this.dados.map(d => d.alcalinidade);
    const residuos = this.dados.map(d => d.residuos);

    this.chart = new Chart(this.graficoCanvas.nativeElement, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Alcalinidade (ppm)',
            data: alcalinidade,
            borderWidth: 2,
            tension: 0.4,
          },
          {
            label: 'Resíduos (mg/L)',
            data: residuos,
            borderWidth: 2,
            tension: 0.4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
      },
    });
  }
}
