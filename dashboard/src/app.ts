import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { DashboardShell } from "./components/dashboard-shell";

@Component({
  selector: "worklog-app",
  standalone: true,
  imports: [RouterOutlet, DashboardShell],
  templateUrl: "./app.html",
})
export class App {}
