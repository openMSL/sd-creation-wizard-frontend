import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, OnInit, Renderer2, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { ShaclFile } from '@models/shacl-file';
import { Shape } from '@models/shape';
import { ApiService } from '@services/api.service';
import { FormfieldControlService } from '@services/form-field.service';
import { Utils } from '@shared/utils';
import { ModalService } from '../_modal';
import Swal from 'sweetalert2';
import {TranslateService} from "@ngx-translate/core";
import {FilesProvider} from "@shared/files-provider";

/**
 * Maps ecosystem IDs returned by the API to human-readable display names.
 * Ecosystems not listed here are displayed with automatic title-casing.
 */
const ECOSYSTEM_DISPLAY_NAMES: Record<string, string> = {
  'gax-trust-framework':     'Gaia-X Trust Framework',
  'trusted-cloud':           'Trusted Cloud',
  'plc-aad-trust-framework': 'PLC AAD Trust Framework',
  'gx4fm-plc-aad':           'GX4FM PLC-AAD',
  'envited-x':               'ENVITED-X',
};

@Component({
  selector: 'app-select-file',
  templateUrl: './select-file.component.html',
  styleUrls: ['./select-file.component.scss']
})
export class SelectFileComponent implements OnInit {

  files: string[];
  /** Dynamic map: category name → list of shape filenames */
  categories: Map<string, string[]> = new Map();
  shaclFile: ShaclFile;
  filteredShapes: Shape[];
  requestError: boolean;
  public trigger: number = 0;
  ecosystem: string = "gax-trust-framework";
  ecosystemList: string[] = [];
  ecosystemDisplayName: string = 'Gaia-X Trust Framework';

  constructor(private apiService: ApiService, private formFieldService: FormfieldControlService, private router: Router,private modalService: ModalService,
              private translate: TranslateService,
              filesProvider: FilesProvider) {
    this.ecosystemList = filesProvider.getEcosystems();
    // Default to first available ecosystem, or fall back to gax-trust-framework
    if (this.ecosystemList.length > 0 && !this.ecosystemList.includes(this.ecosystem)) {
      this.ecosystem = this.ecosystemList[0];
    }
    this.ecosystemDisplayName = this.getDisplayName(this.ecosystem);
    this.requestShapes(this.ecosystem);
  }

  ngOnInit(): void { }

  requestShapes(system: string) {
    this.apiService.getFilesCategorized(system).subscribe(res => {
      this.categories = new Map();
      if (res) {
        Object.keys(res).forEach(category => {
          if (res[category] && res[category].length > 0) {
            this.categories.set(category, res[category]);
          }
        });
      }
    });
  }

  select(name: string): void {
    this.apiService.getJSON(this.ecosystem, name).subscribe(
      res => {
        this.shaclFile = this.formFieldService.readShaclFile(res);
        this.filteredShapes = this.formFieldService.updateFilteredShapes(this.shaclFile);
        if (!this.filteredShapes || this.filteredShapes.length === 0) {
          Swal.fire({
            icon: 'warning',
            title: 'Unsupported shape',
            text: 'This SHACL shape uses features that cannot be rendered as a form yet. You can still upload a hand-edited file via the Upload button.',
            confirmButtonColor: '#673AB7'
          });
          return;
        }
        if (this.filteredShapes.length > 1) {
          this.router.navigate(['/select-shape'], { state: { file: this.shaclFile } });
        }
        else {
          this.updateSelectedShape();
          this.closeModal('upload-modal');
          this.router.navigate(['/form'], { state: { file: this.shaclFile } });
        }
      },
      err => this.requestError = true
    );
  }

  updateSelectedShape(): void {
    const shape = this.filteredShapes[0];
    if (shape !== undefined) {
      this.shaclFile.shapes.find(x => x.name === shape.name).selected = true;
    }
  }

  getFileName(fullFileName: string): string {
      return Utils.removeAfterCharacter(fullFileName);
  }
  openModal(id: string) {
      this.modalService.open(id);
  }

  closeModal(id: string) {
      this.modalService.close(id);
  }
  @ViewChild("uploadanimation")uploadanimation:ElementRef;
  @ViewChild("contents")contents:ElementRef;

  file:any;
  onFileSelected(event: any, id: string){
    this.file = event.target.files[0];
    console.log('file',this.file);
    this.uploadanimation.nativeElement.setAttribute('begin','definite');
    this.uploadanimation.nativeElement.beginElement();
    this.contents.nativeElement.remove();
    console.log(this.contents.nativeElement.color)
    this.modalService.close(id);

  }

  /**
   * Convert an ecosystem ID to a human-readable display name.
   * Uses the lookup table, falling back to title-casing the ID.
   */
  getDisplayName(ecosystemId: string): string {
    if (ECOSYSTEM_DISPLAY_NAMES[ecosystemId]) {
      return ECOSYSTEM_DISPLAY_NAMES[ecosystemId];
    }
    // Fallback: title-case the ID (replace hyphens with spaces)
    return ecosystemId.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  reload(ecosystemId: string) {
    this.ecosystem = ecosystemId;
    this.ecosystemDisplayName = this.getDisplayName(ecosystemId);

    this.requestShapes(this.ecosystem);
    this.trigger++;
  }
}
