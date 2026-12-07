import { Component, OnInit } from '@angular/core';
import { FormulaDevolucionI } from 'src/app/modelos/formuladevolucion.model';
import { PacienteService } from 'src/app/servicios/paciente.service';
import { ActivatedRoute } from '@angular/router';
import { map, debounceTime, switchMap} from 'rxjs/operators';
import { DevolverformulaService } from 'src/app/servicios/devolverformula.service';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ValidatorFn, Validators } from '@angular/forms';
import Swal from 'sweetalert2';
import { MedicoService } from 'src/app/servicios/medico.service';
import { IpsService } from 'src/app/servicios/ips.service';
import { BodegaService } from 'src/app/servicios/bodega.service';
import { MatDialog } from '@angular/material/dialog';
import { IpsComponent } from '../ips/ips.component';
import { MedicosComponent } from '../medicos/medicos.component';


export interface CausaDevolucionI {
  id: string;
  label: string;
  selected?: boolean;
}
@Component({
  selector: 'app-devolverformula',
  templateUrl: './devolverformula.component.html',
  styleUrls: ['./devolverformula.component.css']
})

export class DevolverformulaComponent implements OnInit {

  formulaDevolucion: FormulaDevolucionI = new FormulaDevolucionI();
  facturaForm!: FormGroup;
  pacienteActual: any;
  bodegaActual: any;
  mostrarComponente: Boolean = false;
  hoy!: string;
  minimohoy!: string;
  fechaActual!: Date;
  editarContacto: boolean = false;
  lcausasDisponibles: any[] = [];
  listaDevoluciones: any;
  selectedFile: File | null = null;
  observaciones: string = '';
  nombrebtn!: string;

  // Banderas para mostrar mensajes de validación
  errorCausales: boolean = false;
  errorOtraCausa: boolean = false;

  medicosFiltrados: any[] = [];
  ipsFiltrados: any[] = [];

  constructor(private pacienteService: PacienteService,
    private formuladevolucionService: DevolverformulaService,
    private medicoService: MedicoService,
    private ipsService: IpsService,
    private bodegaService: BodegaService,
    private formBuilder: FormBuilder,
    private activatedRoute: ActivatedRoute,
    public dialog: MatDialog) {
    this.facturaForm = this.formBuilder.group({
      id: [''],
      observacion: ['', Validators.required],
      ips: ['', Validators.required],
      medico: ['', Validators.required],
      fecPrescribe: ['', Validators.required],
      fecSolicitud: [new Date().toISOString().split('T')[0], Validators.required],
      paciente: ['', Validators.required],
      direccion: [''],
      celularPrincipal: [''],
      celularSecundario: [''],
      barrio: [''],
      email: [''],
      otraCausa: [''],
      // FormArray que contendrá un booleano (true/false) por cada causal
      causasDevolucion: this.formBuilder.array([], this.minimoUnCheckboxSeleccionado())
    });
      this.nombrebtn = "Guardar Devolución";
  }

  ngOnInit() {
    this.deshabilitarControles();
    this.cargarCausalesDesdeBD(); // <-- Método que carga las causales al iniciar
    this.activatedRoute.paramMap.subscribe(params => {
      let pacienteId = +params.get('id')!;
      let formulaId = +params.get('idFormula')!;

      if (pacienteId) {
        // Procesar el paciente

        this.pacienteService.getRegistroId(pacienteId).subscribe(cliente => {
          this.procesarPaciente(cliente);

        });

      } else if (formulaId) {
        // Procesar la formula formulaService
        this.formuladevolucionService.getDevolucionFormulaId(formulaId).subscribe(reg => {
          this.formulaDevolucion = reg;
          this.mostrarComponente = true;
          this.pacienteActual = reg.paciente;
          this.mostrarRegistro(reg);

        });


      }

    });


    this.facturaForm.get('medico')!.valueChanges
      .pipe(
        debounceTime(300),
        map(value => {
          if (typeof value === 'string') {
            return value.trim().toLowerCase();
          } else if (value && typeof value === 'object' && 'nombre' in value) {
            return value.nombre.toLowerCase(); // si ya seleccionó un medicamento
          } else {
            return '';
          }
        }),
        switchMap(query => this.medicoService.filtrarMedicos(query))
      )
      .subscribe(results => {
        this.medicosFiltrados = results;
      });


    this.facturaForm.get('ips')!.valueChanges
      .pipe(
        debounceTime(300), // Espera 300 ms después de que el usuario deja de escribir
        map(value => {
          if (typeof value === 'string') {
            return value.trim().toLowerCase();
          } else if (value && typeof value === 'object' && 'nombre' in value) {
            return value.nombre.toLowerCase(); // si ya seleccionó un medicamento
          } else {
            return '';
          }
        }),
        switchMap(query => this.ipsService.filtrarIpss(query))
      )
      .subscribe(results => {
        this.ipsFiltrados = results;
      });

    let bodegaString = sessionStorage.getItem("bodega");
    let bodega = parseInt(bodegaString !== null ? bodegaString : "0", 10);
    this.bodegaService.getRegistroId(bodega)
      .subscribe((resp: any) => {
        this.bodegaActual = resp;
      },
        (err: any) => { console.error(err) }
      );
    this.fechaActual = new Date();
    const date30DaysAgo = new Date(this.fechaActual);
    date30DaysAgo.setDate(this.fechaActual.getDate() - 5);
    this.hoy = this.fechaActual.toISOString().split('T')[0];  // Formato YYYY-MM-DD
    this.minimohoy = date30DaysAgo.toISOString().split('T')[0];  // Formato YYYY-MM-DD
  }


 mostrarRegistro(itemt: FormulaDevolucionI) {
    this.formulaDevolucion = itemt;
    var fp = new Date(itemt.fecPrescribe);
    var fs = new Date(itemt.fecSolicitud);
    // 1. Cargamos los campos básicos en el formulario
    this.facturaForm.patchValue({
      idFormula: itemt.id,
      observacion: itemt.observacion,
      ips: itemt.ips,
      medico: itemt.medico,
      fecPrescribe: fp.toJSON().slice(0, 10),
      fecSolicitud: fs.toJSON().slice(0, 10),
      paciente: itemt.paciente.numDocumento,
      otraCausa: itemt.otraCausa,
    });
    // 2. Mapeamos y marcamos los checkboxes en el FormArray de causasDevolucion
    const formArray = this.facturaForm.get('causasDevolucion') as FormArray;
    if (formArray && this.lcausasDisponibles) {
      this.lcausasDisponibles.forEach((causalDisponible, index) => {
        // Verificamos si el ID de la causal disponible está contenido en el arreglo del registro
        // Nota: Ajusta 'itemt.causasDevolucion' si el arreglo guarda objetos (ej. causal.id) o directamente IDs (ej. 1, 2, 3)
        const estaSeleccionada = itemt.causasDevolucion?.some((c: any) => {
          // Si guardas un arreglo de IDs directos: c === causalDisponible.id
          // Si guardas un arreglo de objetos: c.id === causalDisponible.id o c === causalDisponible.id
          return c === causalDisponible.id || c?.id === causalDisponible.id;
        });
        // Actualizamos el valor del control en esa posición exacta del FormArray
        formArray.at(index).setValue(!!estaSeleccionada);
      });
    }
    // 3. Cambiamos el texto del botón a Actualizar
    this.nombrebtn = "Actualizar";
  }

  /*
   * Validador personalizado para asegurar que al menos un checkbox esté en true
  */
  minimoUnCheckboxSeleccionado(minimo: number = 1): ValidatorFn {
    return (control: AbstractControl) => {
      const formArray = control as FormArray;
      const totalSeleccionados = formArray.controls.filter(control => control.value).length;
      return totalSeleccionados >= minimo ? null : { requerido: true };
    };
  }

  openDialogIps(): void {
    const dialogRef = this.dialog.open(IpsComponent, {
      width: '400px',
      data: { /* puedes pasar datos iniciales aquí */ }
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        // Aquí puedes manejar los datos devueltos, por ejemplo, seleccionar la IPS recién creada
        this.facturaForm.get('ips')!.setValue(result.nombre);
      }
    });
  }


  openDialogMedico(): void {
    const dialogRef = this.dialog.open(MedicosComponent, {
      width: '400px',
      data: { /* puedes pasar datos iniciales aquí */ }
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        // Aquí puedes manejar los datos devueltos, por ejemplo, seleccionar la IPS recién creada
        this.facturaForm.get('medico')!.setValue(result.nombre);
      }
    });
  }



  onOptionSelectedIps(option: any) {
    this.facturaForm.get('ips')?.setValue(option);
  }


  onOptionSelectedMedico(option: any) {
    this.facturaForm.get('medico')?.setValue(option);
  }

  displayIps(ips?: any): string {
    return ips ? ips.nombre : '';
  }

  // Función para mostrar el nombre del médico en el autocompletar
  displayMedico(medico?: any): string {
    return medico ? medico.nombre : '';
  }

  autocompletadoValido(options: any[]): ValidatorFn {
    return (control: AbstractControl): { [key: string]: any } | null => {
      const valorIngresado = control.value;
      const valido = options.some(option => option.nombre === valorIngresado);
      return !valido ? { 'opcionInvalida': { value: control.value } } : null;
    };
  }

  public buscarDocumento() {
    this.deshabilitarControles(); // Deshabilitamos inicialmente
    const documentoInput = this.facturaForm.get('paciente')!.value;
    this.pacienteService.getRegistroDocumento(documentoInput).subscribe({
      next: (cliente) => {
        // 1. ESCENARIO: El documento no existe en la base de datos (arreglo vacío o nulo)
        if (!cliente || cliente.length === 0) {
          this.pacienteActual = null;
          this.mostrarComponente = false
          Swal.fire({
            icon: 'warning',
            title: 'PACIENTE NO ENCONTRADO',
            text: 'El paciente no se encuentra registrado en la base de datos, Verificar la comprobacion de derecho.',
            confirmButtonColor: '#1e3a8a' // Azul profesional acorde a tu tabla
          });
          return;
        }
        // 2. ESCENARIO: Documento duplicado
        if (cliente.length > 1) {
          Swal.fire({
            icon: 'error',
            title: 'DOCUMENTO DUPLICADO',
            text: 'Este documento está duplicado en la base de datos. Identifique claramente al paciente para entregar el medicamento.',
          });
          return;
        }
        // 3. ESCENARIO: Encontrado exitosamente (longitud === 1)
        if (cliente.length === 1) {
          this.procesarPaciente(cliente[0]);
        }
      },
      error: (err) => {
        console.error('Error al buscar documento:', err);
        Swal.fire({
          icon: 'error',
          title: 'Error de Conexión',
          text: 'No se pudo consultar la base de datos en este momento.',
        });
      }
    });
  }

  private procesarPaciente(cliente: any): void {
    this.formulaDevolucion.paciente = cliente;
    this.pacienteActual = cliente;
    this.mostrarComponente = true;

 this.formuladevolucionService.getDevolucionFormulaIdPaciente(cliente.idPaciente).subscribe({
      next: (resp: any[]) => {
        this.listaDevoluciones = resp;
      },
      error: (err) => {
        console.error('Error al cargar las causales:', err);
        Swal.fire('Error', 'No se pudieron cargar devoluciones a este paciente.', 'error');
      }
    });


    // 👉 Rellenar el formulario con los datos del paciente
    this.facturaForm.patchValue({
      direccion: this.pacienteActual.direccion,
      celularPrincipal: this.pacienteActual.celularPrincipal,
      celularSecundario: this.pacienteActual.celularSecundario,
      barrio: this.pacienteActual.barrio,
      email: this.pacienteActual.email
    });

    if (this.pacienteActual.estado === true) {
      if (this.pacienteActual.dispensario === "SISM DISPENSARIO") {
        const municipioPaciente = this.pacienteActual.municipio.codigo;
        const municipioPortabilidad = this.pacienteActual.mpoportabilidad?.codigo;
        const fechaVencimientoPortabilidad = new Date(this.pacienteActual?.fecVencePortabilidad);
        const fechaActual = new Date(this.fechaActual);
        if (this.bodegaActual.municipio === municipioPaciente ||
          (this.pacienteActual.portabilidad &&
            this.bodegaActual.municipio === municipioPortabilidad &&
            fechaVencimientoPortabilidad >= fechaActual)) {
          this.habilitarControles();
          this.facturaForm.updateValueAndValidity();
        } else {
          Swal.fire({
            icon: 'warning',
            title: `OTRO MUNICIPIO`,
            text: `El paciente está en otro municipio o portabilidad vencida.`,
          });
        }

      } else {
        Swal.fire({
          icon: 'warning',
          title: `OTRO DISPENSARIO`,
          text: `El paciente pertenece a otro dispensario.`,
        });
      }

    } else {
      Swal.fire({
        icon: 'info',
        title: `INACTIVO`,
        text: `El paciente está inactivo. No se puede generar la entrega de medicamentos.`,
      });
    }
  }

  
//carga las causales de la BD y construye dinámicamente los controles booleanos en el FormArray   
  cargarCausalesDesdeBD(): void {
    this.formuladevolucionService.getCausasDevolucion().subscribe({
      next: (resp: any[]) => {
        this.lcausasDisponibles = resp.map(item => ({
        id: item[0],       // Posición 0 es el ID (ej: 1, 2, 3...)
        nombre: item[1]    // Posición 1 es la descripción/nombre de la causal
      }));        const formArray = this.facturaForm.get('causasDevolucion') as FormArray;
        
        // Limpiamos por seguridad y agregamos un FormControl (false) por cada causal existente
        formArray.clear();
        this.lcausasDisponibles.forEach(() => {
          formArray.push(this.formBuilder.control(false));
        });
      },
      error: (err) => {
        console.error('Error al cargar las causales:', err);
        Swal.fire('Error', 'No se pudieron cargar las causales de devolución.', 'error');
      }
    });
  }

  // Getter para acceder fácilmente al FormArray desde la clase o plantilla
  get causasFormArray(): FormArray {
    return this.facturaForm.get('causasDevolucion') as FormArray;
  }

  //Función para recorrer y obtener los IDs reales de las causales que fueron seleccionadas
   
  obtenerIdsCausalesSeleccionadas(): number[] {
    const seleccionadas: number[] = [];
    this.causasFormArray.controls.forEach((control, index) => {
      if (control.value === true) {
        seleccionadas.push(this.lcausasDisponibles[index].id); // O .codigo según tu BD
      }
    });
    return seleccionadas;
  }

  // Valida si la opción "Otro" (puedes identificarla por ID o por nombre) fue seleccionada
   
isOtroSelected(): boolean {
    return this.causasFormArray.controls.some((control, index) => {
      const nombreCausal = this.lcausasDisponibles[index]?.nombre?.toLowerCase().trim() || '';
      return control.value === true && nombreCausal === 'otro';
    });
  }

  habilitarControles(): void {
    this.facturaForm.get('observacion')?.enable();
    this.facturaForm.get('ips')?.enable();
    this.facturaForm.get('medico')?.enable();
    this.facturaForm.get('fecPrescribe')?.enable();
    this.facturaForm.get('fecSolicitud')?.enable();
  }

  deshabilitarControles(): void {
    this.facturaForm.get('observacion')?.disable();
    this.facturaForm.get('ips')?.disable();
    this.facturaForm.get('medico')?.disable();
    this.facturaForm.get('fecPrescribe')?.disable();
    this.facturaForm.get('fecSolicitud')?.disable();
  }

  // Validación actualizada del formulario incluyendo la obligatoriedad de las causales
   validarFormulario(): boolean {
    let esValido = true;

    // 1. Validar que exista al menos una causal seleccionada (El FormArray ya lo valida con el validador)
    const idsSeleccionados = this.obtenerIdsCausalesSeleccionadas();
    if (idsSeleccionados.length === 0) {
      this.errorCausales = true;
      esValido = false;
    } else {
      this.errorCausales = false;
    }
    // 2. VALIDACIÓN ESTRICTA DE "OTRO": Si 'Otro' está seleccionado y el texto está vacío
// Obtener el control de otraCausa del formulario
    const controlOtraCausa = this.facturaForm.get('otraCausa');
    const valorOtraCausa = controlOtraCausa?.value ? controlOtraCausa.value.trim() : '';

    // Validación estricta usando el formulario
    if (this.isOtroSelected() && valorOtraCausa === '') {

      this.errorOtraCausa = true;
      esValido = false; // Bloquea el avance
    } else {
      this.errorOtraCausa = false;
    }
    return esValido;
  }

  calcularEdad(fn: Date): string {
    if (fn !== null && fn !== undefined) {
      const convertAge = new Date(fn);
      const timeDiff = Math.abs(Date.now() - convertAge.getTime());
      let edad = Math.floor((timeDiff / (1000 * 3600 * 24)) / 365);
      if (edad) {
        return edad.toString();
      }
    }
    return '-';
  }

  cancelarEdicion() {
    this.editarContacto = false;
  }

  enEdicion() {
    this.editarContacto = true;
  }

  validarCelular(celular: string): boolean {
    const regex = /^[3][0-9]{9}$/; // Ej. para Colombia: empieza por 3, 10 dígitos
    return regex.test(celular);
  }

  validarEmail(email: string): boolean {
    const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return regex.test(email);
  }

  guardarDatosContacto() {
    // Obtener y limpiar los valores del formulario
    this.pacienteActual.celularPrincipal = String(this.facturaForm.get('celularPrincipal')!.value || '').trim();
    this.pacienteActual.celularSecundario = String(this.facturaForm.get('celularSecundario')!.value || '').trim();
    this.pacienteActual.direccion = String(this.facturaForm.get('direccion')!.value || '').trim();
    this.pacienteActual.barrio = String(this.facturaForm.get('barrio')!.value || '').trim();
    this.pacienteActual.email = String(this.facturaForm.get('email')!.value || '').trim().toLowerCase();


    // Validar celular solo si se ingresó
    if (this.pacienteActual.celularPrincipal && !this.validarCelular(this.pacienteActual.celularPrincipal)) {
      Swal.fire('Celular inválido', 'Si ingresa un celular principal, debe tener un formato válido.', 'warning');
      return;
    }

    // Validar email solo si se ingresó
    if (this.pacienteActual.email && !this.validarEmail(this.pacienteActual.email)) {
      Swal.fire('Correo inválido', 'Si ingresa un correo electrónico, debe tener un formato válido.', 'warning');
      return;
    }

    Swal.fire({
      title: '¿Desea actualizar?',
      html: `
      <p style="margin:2px 0;"><strong>Teléfono Principal:</strong> ${this.pacienteActual.celularPrincipal}</p>
      <p style="margin:2px 0;"><strong>Teléfono Secundario:</strong> ${this.pacienteActual.celularSecundario}</p>
      <p style="margin:2px 0;"><strong>Dirección:</strong> ${this.pacienteActual.direccion}</p>
      <p style="margin:2px 0;"><strong>Barrio:</strong> ${this.pacienteActual.barrio}</p>
      <p style="margin:2px 0;"><strong>Correo:</strong> ${this.pacienteActual.email}</p>   
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Actualizar!'
    }).then((result) => {
      if (result.isConfirmed) {
        // Llama al servicio para guardar los datos

        this.pacienteService.update(this.pacienteActual).subscribe({
          next: (resp: any) => {

            Swal.fire({
              icon: 'success',
              title: `Actualización exitosa`,
              text: `Los datos de contacto del paciente ${this.pacienteActual.pNombre} ${this.pacienteActual.sNombre} ${this.pacienteActual.pApellido} ${this.pacienteActual.sApellido} fueron actualizados correctamente.`,
            });
          },
          error: (error) => {
            console.error('❌ Error actualizando el registro', error);
            Swal.fire('Error', 'No se pudo actualizar el registro.', 'error');
          }
        });

      }
    });
    this.editarContacto = false;
  }

guardarDevolucion(): void {
  if (!this.facturaForm.valid) {
    Swal.fire({
      icon: 'warning',
      title: '¡Alerta!',
      text: '¡Datos incompletos para crear la devolucion de la fórmula en la base de datos!'
    });
    return;
  }
  // 1. Validar rango de fechas de prescripción
  const fechaPrescribe = new Date(this.facturaForm.get('fecPrescribe')?.value);
  const fechaHoy = new Date();
  // Normalizamos a 00:00:00 para comparar solo fechas sin importar la hora
  fechaPrescribe.setHours(0, 0, 0, 0);
  fechaHoy.setHours(0, 0, 0, 0);
  const fechaLimite = new Date(fechaHoy);
  fechaLimite.setDate(fechaLimite.getDate() - 30); // 30 días atrás
  // Si la fecha es futura o es más antigua que 30 días
  if (fechaPrescribe > fechaHoy || fechaPrescribe < fechaLimite) {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: 'La fecha digitada en la prescripción de la fórmula está fuera del rango permitido (máximo 30 días). Corregirla y continuar.'
    });
    return;
  }
  // 2. Validar que la bodega permita dispensación
  if (!this.bodegaActual?.dispensa) {
    Swal.fire({
      icon: 'warning',
      title: '¡Alerta!',
      text: `La bodega ${this.bodegaActual?.nombre || ''} donde está logueado el usuario no está habilitada para dispensar fórmulas a pacientes.`
    });
    return;
  }
  // 3. Confirmación y ejecución
  
 // Determinamos los textos dinámicos según el estado del botón
  const esActualizar = this.nombrebtn === 'Actualizar';
  Swal.fire({
    title: esActualizar ? '¿Actualizar devolución?' : '¿Guardar devolución?',
    text: esActualizar 
      ? 'Se actualizarán los cambios de la devolución en el sistema.' 
      : 'Se guardará la devolución de la fórmula en el sistema.',
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#3085d6',
    cancelButtonColor: '#d33',
    confirmButtonText: '¡Sí, confirmar!',
    cancelButtonText: 'Cancelar'
  }).then((result) => {
    if (result.isConfirmed) {
      this.agregarDevolucion();
    }
  });
}


  cancelar(): void {
     // Limpiar formulario y resetear causales del FormArray
        const formArray = this.facturaForm.get('causasDevolucion') as FormArray;
        if (formArray) {
          formArray.controls.forEach(control => control.setValue(false));
        }        
        this.facturaForm.reset();       
        this.facturaForm.get('paciente')?.setValue(this.pacienteActual.numDocumento);
         this.nombrebtn = "Guardar Devolución";
         this.formulaDevolucion.id=NaN;
  }


 public agregarDevolucion(): void {
    // LLAMAMOS A LA VALIDACIÓN GENERAL PRIMERO
    if (!this.validarFormulario() || this.facturaForm.invalid) {
      this.facturaForm.markAllAsTouched();
      
      // Alerta específica si el error es en el campo "Otro"
// Obtener el control de otraCausa del formulario
    const controlOtraCausa = this.facturaForm.get('otraCausa');
    const valorOtraCausa = controlOtraCausa?.value ? controlOtraCausa.value.trim() : '';

    // Validación estricta usando el formulario
    if (this.isOtroSelected() && valorOtraCausa === '') {
      
        Swal.fire({
          icon: 'warning',
          title: '¡Campo obligatorio!',
          text: 'Ha seleccionado la causal "Otro", por favor especifique el detalle en el cuadro de texto.'
        });
      } else {
        Swal.fire({
          icon: 'warning',
          title: '¡Atención!',
          text: 'Debe completar los campos obligatorios y seleccionar al menos una causal de devolución.'
        });
      }
      return; // ⛔ AQUÍ SE DETIENE Y NO DEJA AVANZAR
    }
    const bodegaString = sessionStorage.getItem("bodega");
    const funcionario = sessionStorage.getItem("nombre") || "";
    const bodega = parseInt(bodegaString !== null ? bodegaString : "0", 10);
    // Mapeo de datos al objeto de la entidad
    this.formulaDevolucion.idBodega = bodega;
    this.formulaDevolucion.ips = this.facturaForm.get('ips')?.value;
    this.formulaDevolucion.medico = this.facturaForm.get('medico')?.value;
    this.formulaDevolucion.fecPrescribe = this.facturaForm.get('fecPrescribe')?.value;
    this.formulaDevolucion.observacion = (this.facturaForm.get('observacion')?.value || '').toUpperCase();
    this.formulaDevolucion.funcionariocreaformula = funcionario;
    // 🛠️ CORRECCIÓN CLAVE: Debe coincidir exactamente con el nombre del atributo en tu Entidad Java (causaDevolucion)
    this.formulaDevolucion.causasDevolucion = this.obtenerIdsCausalesSeleccionadas();     
    this.formulaDevolucion.otraCausa = this.isOtroSelected() 
  ? (this.facturaForm.get('otraCausa')?.value || '').trim() 
  : '';
    // Mapeo de datos del paciente
    this.formulaDevolucion.codEps = this.pacienteActual.eps.codigo;
    this.formulaDevolucion.regimen = this.pacienteActual.regimen;
    this.formulaDevolucion.categoria = this.pacienteActual.categoria.codigo;
    // Petición al Backend

     // Determinamos si es actualización según el botón o la existencia de un ID
    const esActualizar = this.nombrebtn === 'Actualizar';

    // Seleccionamos dinámicamente el método del servicio y los mensajes
    const peticionService = esActualizar 
      ? this.formuladevolucionService.updateDevolucion(this.formulaDevolucion) // Asegúrate que tu servicio tenga este método (o put)
      : this.formuladevolucionService.createDevolucion(this.formulaDevolucion);

    const tituloExito = esActualizar ? '¡Actualizado!' : '¡Registrado!';
    const mensajeExito = esActualizar ? '¡La devolución ha sido actualizada correctamente!' : '¡La devolución ha sido agregada correctamente!';
    const mensajeError = esActualizar ? '¡No se pudo actualizar la devolución de la fórmula!' : '¡No se pudo guardar la devolución de la fórmula en la base de datos!';
   
    // Ejecución de la petición HTTP dinámica
    peticionService.subscribe({
      next: (resp) => {
        Swal.fire({
          icon: 'success',
          title: tituloExito,
          text: mensajeExito
        });
         this.nombrebtn = "Guardar Devolución";

        // Recargar la lista de devoluciones del paciente
        const idPacienteActual = this.formulaDevolucion.paciente?.idPaciente || this.pacienteActual?.idPaciente;
        if (idPacienteActual) {
          this.formuladevolucionService.getDevolucionFormulaIdPaciente(idPacienteActual).subscribe({
            next: (listaResp: any[]) => {
              this.listaDevoluciones = listaResp;
            },
            error: (err) => {
              console.error('Error al cargar las devoluciones del paciente:', err);
              Swal.fire('Error', 'No se pudieron cargar las devoluciones de este paciente.', 'error');
            }
          });
        }

        // Limpiar formulario y resetear causales del FormArray
        const formArray = this.facturaForm.get('causasDevolucion') as FormArray;
        if (formArray) {
          formArray.controls.forEach(control => control.setValue(false));
        }
        
        this.facturaForm.reset();       
        this.facturaForm.get('paciente')?.setValue(this.pacienteActual.numDocumento);
      },
      error: (err) => {
        Swal.fire({
          icon: 'error',
          title: 'Error...',
          text: mensajeError,
          footer: err?.error?.mensaje || err?.mensaje || 'Error de conexión con el servidor'
        });
      }
    });
 

  }

  onInputOtroChange(): void {
    const valorOtraCausa = this.facturaForm.get('otraCausa')?.value || '';
    
    if (valorOtraCausa.trim() !== '') {
      this.errorOtraCausa = false;
    }
  }

    eliminarRegistro(itemt: FormulaDevolucionI) {
      Swal.fire({
        title: 'Eliminar devolución?',
        text: `Se eliminara el registro de devolución de formula Nro.` + itemt.id + ` de la base de datos.`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Si, eliminar!'
      }).then((result) => {
        if (result.isConfirmed) {
          this.formuladevolucionService.delete(itemt.id).subscribe(resp => {
            this.listaDevoluciones = this.listaDevoluciones.filter((cli:FormulaDevolucionI) => cli !== itemt);
            Swal.fire({
              icon: 'success',
              title: `Ok`,
              text: `El registro de devolucion de formula ha sido eliminado correctamente.`,
            });
          },
            err => {
              Swal.fire({
                icon: 'error',
                title: `Error`,
                text: err.error.mensaje,
              });
            });
        }
      });
    }


  onFileSelected(event: any, itemt: any) {
    this.selectedFile = event.target.files[0];

    if (!this.selectedFile) {
      return;
    }

    // Validar que sea PDF
    const isPdf = this.selectedFile.type === 'application/pdf' || this.selectedFile.name.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      Swal.fire({
        icon: 'warning',
        title: 'ERROR PDF ',
        text: '❌ Solo se permiten archivos PDF como soporte de la formula',
      });

      event.target.value = ''; // Limpiar selección del input
      this.selectedFile = null;
      return;
    }



    if (itemt.urlFormula) {
      Swal.fire({
        title: 'Reemplazar el Soporte',
        text: 'Esta seguro de reemplzar el soporte existente de la formula por este otro, este cambio ya no se podra reversar',
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#3085d6',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Si, reemplazar!'
      }).then((result) => {
        if (result.isConfirmed) {
          this.onUpload(itemt);
        }
      });

    }
    else {

      this.onUpload(itemt);
    }
  }

  onUpload(item: any) {
    if (!this.selectedFile) {
      Swal.fire({
        icon: 'info',
        title: 'Pendiente',
        text: `No se ha seleccionado el soporte en DPF de la fórmula a devolver Nro. ${item.id}. para ser cargada a la nube`,
      });
      return;
    }

    this.formuladevolucionService.subirFormula(this.selectedFile, item.id).subscribe({
      next: (resp: string) => {
        item.urlFormula = resp;
        item.editingSoporte = false;
        Swal.fire({
          icon: 'success',
          title: 'Ok',
          text: `El soporte de la formula a devolver Nro. ${item.id} fue cargado correctamenteen el bucket S3 ${resp}`,
        });
      },
      error: (err) => {
        console.error("❌ Error al subir:", err);
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: `Error al cargar el soporte de la fórmula a devolver Nro. ${item.idFormula}.`,
        });
      }
    });

  }

  verArchivo(url: string) {
     if (!url) {
    Swal.fire({
      icon: 'warning',
      title: 'Sin soporte',
      text: 'Esta devolución no tiene un documento de soporte asociado.'
    });
    return;
  }
  window.open(url, '_blank');
  }

  public editarSoporte(itemt: any) {
    this.listaDevoluciones.forEach((p: any) => p.editingSoporte = false);
    itemt.editingSoporte = true;


  }
  public cancelSoporte(itemt: any) {
    itemt.editingSoporte = false;
  }


verResumenDevolucionDesdeItem(itemt: any): void {
    const observacionGeneral = itemt.observacion || 'Sin observaciones';
    const valorOtraCausa = itemt.otraCausa || '';
    const idsCausalesGuardadas = itemt.causasDevolucion || []; // Arreglo de IDs que viene del objeto

    // 1. Cruzamos los IDs guardados en el objeto con tu lista de causales disponibles
    const causasSeleccionadas: string[] = [];

    if (this.lcausasDisponibles && idsCausalesGuardadas.length > 0) {
      this.lcausasDisponibles.forEach(causalDisponible => {
        const estaIncluida = idsCausalesGuardadas.some((idCausal: any) => {
          return idCausal === causalDisponible.id || idCausal?.id === causalDisponible.id;
        });

        if (estaIncluida) {
          causasSeleccionadas.push(causalDisponible.nombre);
        }
      });
    }

    // 2. Construimos la estructura HTML para SweetAlert2
    let htmlContenido = '<div style="text-align: left; font-size: 14px;">';

    // Sección de Causales
    htmlContenido += '<p><strong>📋 Causales de devolución:</strong></p>';
    if (causasSeleccionadas.length > 0) {
      htmlContenido += '<ul style="margin-top: 5px; padding-left: 20px;">';
      causasSeleccionadas.forEach(nombre => {
        htmlContenido += `<li style="margin-bottom: 4px;">${nombre}</li>`;
      });
      htmlContenido += '</ul>';
    } else {
      htmlContenido += '<p style="color: #6c757d; font-style: italic;">No hay causales registradas.</p>';
    }

    // Sección de Otra Causa (Si tiene contenido)
    if (valorOtraCausa.trim() !== '') {
      htmlContenido += `<p style="margin-top: 15px;"><strong>📌 Detalle (Otro):</strong><br>${valorOtraCausa}</p>`;
    }

    // Sección de Observación General
    htmlContenido += `<p style="margin-top: 15px;"><strong>💬 Observación general:</strong><br>${observacionGeneral}</p>`;
    
    htmlContenido += '</div>';

    // 3. Lanzamos el Swal.fire con el botón de impresión habilitado
    Swal.fire({
      title: 'Detalles de la Devolución',
      html: htmlContenido,
      icon: 'info',
      showCancelButton: true,
      showDenyButton: true,            // Habilitamos el tercer botón para imprimir
      confirmButtonText: 'Aceptar',
      denyButtonText: '🖨️ Imprimir tirilla', // Texto del botón de impresión
      cancelButtonText: 'Cerrar',
      confirmButtonColor: '#3085d6',
      denyButtonColor: '#28a745',       // Color verde distintivo para imprimir
      width: '550px'
    }).then((result) => {
      // Si el usuario hace clic en el botón "Imprimir tirilla"
      if (result.isDenied) {
        this.imprimirDovolucion(itemt);
      }
    });
  }
  

  async generarContenidoDevolucion(itemt: any): Promise<string> {
  console.log("ya llegue para imprimir la tirilla");
  const bodega = await this.bodegaService.getRegistroId(itemt.idBodega).toPromise();
  const fechaSolicitud = new Date(itemt.fecSolicitud);
  const fechaFormateada = new Intl.DateTimeFormat('es-CO', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  }).format(fechaSolicitud);

  const nombrePaciente = `${itemt.paciente?.pNombre ?? ''} ${itemt.paciente?.sNombre ?? ''} ${itemt.paciente?.pApellido ?? ''} ${itemt.paciente?.sApellido ?? ''}`.trim();

  // Generamos el HTML de las causas y la observación
  const detalleDevolucionHTML = this.generarDetalleDevolucion(itemt);

  return `
    <div class="text-center bold title">FORMATO DE DEVOLUCION</div>
    <div class="text-center bold title">DE FORMULA</div>
    <div class="text-center bold title">SISM</div>
    <div class="text-center" style="font-size: 10px;">Nit 900018045-5</div>
    <div class="text-center" style="font-size: 10px;">${bodega?.direccion ?? ''}</div>

    <div class="divider"></div>

    <table class="info-table">
      <tr><td class="bold" style="width: 30%;">Devolución #:</td><td>${itemt.id}</td></tr>
      <tr><td class="bold">Fecha:</td><td>${fechaFormateada}</td></tr>
      <tr><td class="bold">Documento:</td><td>${itemt.paciente.numDocumento}</td></tr>
      <tr><td class="bold">Paciente:</td><td>${nombrePaciente}</td></tr>
      <tr><td class="bold">Médico:</td><td>${itemt.medico.nombre}</td></tr>
    </table>

    <div class="divider"></div>

    <table class="info-table">
      <tr><td class="bold" style="width: 30%;">Dispensario:</td><td>${bodega?.puntoEntrega ?? ''}</td></tr>
      <tr><td class="bold">Funcionario:</td><td>${itemt.funcionariocreaformula}</td></tr>
      <tr><td class="bold">Convenio:</td><td>${itemt.paciente.eps.nombre}</td></tr>
    </table>

    <div class="divider"></div>
    <div class="text-center bold" style="margin-bottom: 6px;">MOTIVO DE LA DEVOLUCIÓN</div>

    <!-- SECCIÓN DE CAUSALES Y OBSERVACIONES -->
    ${detalleDevolucionHTML}

     <div class="text-center" style="font-size: 10px;">Decreto Único Reglamentario 780 de 2016 (Artículos 2.5.3.10.15 al 2.5.3.10.19) </div>

<div class="divider"></div>

    <!-- SECCIÓN DE FIRMA MEJORADA -->
    <div class="signature-section" style="display: flex; flex-direction: column; gap: 8px; width: 100%; margin-top: 15px;">
      <div style="display: flex; align-items: flex-end; width: 100%;">
        <span style="white-space: nowrap; padding-right: 4px; font-weight: bold;">Firma:</span>
        <span class="signature-line" style="flex: 1; border-bottom: 1px solid #000; height: 1px; display: inline-block;"></span>
      </div>
      <div style="display: flex; align-items: flex-end; width: 100%;">
        <span style="white-space: nowrap; padding-right: 4px; font-weight: bold;">Documento:</span>
        <span class="signature-line" style="flex: 1; border-bottom: 1px solid #000; height: 1px; display: inline-block;"></span>
      </div>
      <div style="display: flex; align-items: flex-end; width: 100%;">
        <span style="white-space: nowrap; padding-right: 4px; font-weight: bold;">Celular:</span>
        <span class="signature-line" style="flex: 1; border-bottom: 1px solid #000; height: 1px; display: inline-block;"></span>
      </div>
    </div>

    <div class="footer-note bold" style="margin-top: 15px; text-align: center;">
      Servicios Integrales de Salud del Magdalena.
    </div>
    <div class="footer-note" style="text-align: center;">
      ¡Su salud en buenas manos!.
    </div>
  `;
}


private generarDetalleDevolucion(itemt: any): string {
  const idsCausalesGuardadas = itemt.causasDevolucion || [];
  const causasSeleccionadas: string[] = [];

  // Cruzamos los IDs guardados con las causales disponibles en memoria
  if (this.lcausasDisponibles && idsCausalesGuardadas.length > 0) {
    this.lcausasDisponibles.forEach(causalDisponible => {
      const estaIncluida = idsCausalesGuardadas.some((idCausal: any) => {
        return idCausal === causalDisponible.id || idCausal?.id === causalDisponible.id;
      });

      if (estaIncluida) {
        causasSeleccionadas.push(causalDisponible.nombre);
      }
    });
  }

  let htmlCausales = '';
  if (causasSeleccionadas.length > 0) {
    htmlCausales += '<ul style="margin: 0; padding-left: 15px; font-size: 11px;">';
    causasSeleccionadas.forEach(nombre => {
      htmlCausales += `<li style="margin-bottom: 3px;">${nombre}</li>`;
    });
    htmlCausales += '</ul>';
  } else {
    htmlCausales = '<div style="font-style: italic;">No se registraron causales específicas.</div>';
  }

  // Estructura final para la sección de motivo
  let contenidoDetalle = `
    <div style="font-size: 11px; margin-bottom: 8px;">
      <div class="bold" style="margin-bottom: 2px;">Causales:</div>
      ${htmlCausales}
    </div>
  `;

  // Si tiene texto en "Otra Causa", lo agregamos
  if (itemt.otraCausa && itemt.otraCausa.trim() !== '') {
    contenidoDetalle += `
      <div style="font-size: 11px; margin-bottom: 8px;">
        <span class="bold">Detalle (Otro):</span> 
        <div>${itemt.otraCausa}</div>
      </div>
    `;
  }

  // Agregamos la Observación General
  const observacion = itemt.observacion && itemt.observacion.trim() !== '' ? itemt.observacion : 'Sin observaciones';
  contenidoDetalle += `
    <div style="font-size: 11px; margin-bottom: 6px;">
      <span class="bold">Observación:</span>
      <div>${observacion}</div>
    </div>
    <div class="divider"></div>
  `;

  return contenidoDetalle;
}

  
  async imprimirDovolucion(itemt: any): Promise<void> {
  const contenido = await this.generarContenidoDevolucion(itemt);
  await this.imprimirHTML(contenido);
}


  private async imprimirHTML(contenido: string): Promise<void> {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'absolute';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = 'none';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          @page {
            size: 80mm auto;
            margin: 0;
          }
          body {
            font-family: 'Arial', 'Helvetica', sans-serif;
            width: 72mm;
            margin: 0 auto;
            padding: 4mm 2mm;
            color: #000;
            font-size: 11px;
            line-height: 1.3;
            -webkit-print-color-adjust: exact;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .bold { font-weight: bold; }
          .title { font-size: 14px; margin-bottom: 2px; }
          .subtitle { font-size: 12px; margin-bottom: 6px; }
          .divider { border-top: 1px dashed #000; margin: 6px 0; }
          .info-table, .items-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11px;
          }
          .info-table td {
            padding: 2px 0;
            vertical-align: top;
          }
          .items-table th {
            border-bottom: 1px solid #000;
            text-align: left;
            padding: 3px 0;
          }
          .items-table td {
            padding: 3px 0;
            vertical-align: top;
          }
          .signature-section {
            margin-top: 15px;
            font-size: 10px;
          }
          .signature-line {
            border-bottom: 1px solid #000;
            margin-top: 18px;
            display: inline-block;
            width: 100%;
          }
          .total-box {
            font-size: 13px;
            padding: 4px 0;
            margin-top: 6px;
            border-top: 1px solid #000;
            border-bottom: 1px double #000;
          }
        </style>
      </head>
      <body onload="window.print(); setTimeout(() => window.close(), 500);">
        ${contenido}
      </body>
      </html>
    `);
    doc.close();
  }

  setTimeout(() => {
    document.body.removeChild(iframe);
  }, 3000);
}


}
