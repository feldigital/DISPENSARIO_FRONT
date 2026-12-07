import { MedicamentoI } from './medicamento.model';
import { ItemFormulaEntregaI } from './itemformulaentrega.model';
import { HistorialMensajeI } from './historialMensaje';

export class ItemFormulaI {
  idItem: number=NaN;
  medicamento!: MedicamentoI;
  cantidad: number = 1;
  precioUnitario: number = 0.0; 
  importe: number=0.0;
  frecuencia:string="1 Cada 24 Horas";
	duracion:string="0";
  habilitarCantidad:boolean=false;
  totalEntregado:number=0;
  canalPqrs:string="";
  fechaPqrs: Date | null = null;
  editing: boolean  = false;
  entregaEfectiva: boolean  = true;
  items: Array<ItemFormulaEntregaI> = [];
  itemsMensaje: Array<HistorialMensajeI> = [];
  //precioAplicado: number = 0.0; // Guardaremos aquí el precio final decidido

  /*
  public calcularImporte(): number {
    return this.cantidad * this.precioAplicado;
  }
*/
  
  public calcularImporte(): number {
    return this.cantidad * this.precioUnitario;
  }

  
  calcularTotalEntregado(): number {
    var total = 0;
    this.items.forEach((item: ItemFormulaEntregaI) => {
      total += item.cantidadEntregada;
    });
    return total;
  }

}
 
