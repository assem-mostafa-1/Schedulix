
// ==========================================
// SCHEDULIX - CPU SCHEDULING SIMULATOR
// ==========================================

// Application State
let processes = [
    { id: "P1", arrival: 0, burst: 24, priority: 3 },
    { id: "P2", arrival: 0, burst: 3, priority: 1 },
    { id: "P3", arrival: 0, burst: 3, priority: 2 }
];

let currentResult = null;
let selectedAlgorithm = "rr";

const MAX_SIMULATION_TIME = 100000;

const colors = [
    "#353535", "#505050", "#686868", "#7f7f7f",
    "#969696", "#454545", "#606060", "#777777"
];

// DOM Elements
const $ = id => document.getElementById(id);

const elements = {
    count: $("sCount"),
    cpu: $("sCpu"),
    wait: $("sWait"),
    switches: $("sSwitch"),
    badge: $("processBadge"),
    pid: $("pid"),
    arrival: $("arrival"),
    burst: $("burst"),
    priority: $("priority"),
    rows: $("processRows"),
    algorithm: $("algorithms"),
    quantum: $("quantum"),
    agingEnabled: $("agingEnabled"),
    agingInterval: $("agingInterval"),
    agingStep: $("agingStep"),
    agingNote: $("agingSettingsNote"),
    gantt: $("ganttArea"),
    legend: $("ganttLegend"),
    metrics: $("metricsRows"),
    run: $("runBtn"),
    compare: $("compareBtn")
};

// Algorithm Names
const algorithmNames = {
    fcfs: "FCFS",
    sjf: "SJF",
    srtf: "SRTF",
    rr: "ROUND ROBIN",
    priority: "PRIORITY",
    ppriority: "PREEMPTIVE PRIORITY",
    prr: "PRIORITY + RR"
};

// Navigation
function navigateTo(sectionId) {
    document.querySelectorAll("[data-target]").forEach(item => {
        item.classList.toggle(
            "active",
            item.dataset.target === sectionId
        );
    });

    const target = $(sectionId);

    if (target) {
        target.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }
}

document.querySelectorAll("[data-target]").forEach(item => {
    item.addEventListener("click", () => {
        navigateTo(item.dataset.target);
    });

    item.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            navigateTo(item.dataset.target);
        }
    });
});

// Priority Aging Configuration
function agingConfig() {
    return {
        enabled: elements.agingEnabled.checked,
        interval: Number(elements.agingInterval.value),
        step: Number(elements.agingStep.value)
    };
}

function updateAgingUI() {
    const enabled = elements.agingEnabled.checked;

    elements.agingInterval.disabled = !enabled;
    elements.agingStep.disabled = !enabled;

    elements.agingNote.textContent = enabled
        ? "Priority Aging is enabled."
        : "Priority Aging is disabled.";

    $("agingBadge").textContent = enabled
        ? "AGING ON"
        : "AGING OFF";
}

// Input Validation
function validateInteger(value, minimum = 0, maximum = MAX_SIMULATION_TIME) {
    const number = Number(value);

    return (
        value !== "" &&
        Number.isSafeInteger(number) &&
        number >= minimum &&
        number <= maximum
    );
}

function validateWorkload(list) {
    if (!list.length) {
        return "Please add at least one process.";
    }

    let totalBurst = 0;
    let maximumArrival = 0;

    for (const process of list) {
        if (
            !process.id ||
            !validateInteger(String(process.arrival)) ||
            !validateInteger(String(process.burst), 1) ||
            !validateInteger(String(process.priority), 1)
        ) {
            return "One or more processes contain invalid values.";
        }

        totalBurst += process.burst;
        maximumArrival = Math.max(
            maximumArrival,
            process.arrival
        );
    }

    if (
        maximumArrival + totalBurst >
        MAX_SIMULATION_TIME
    ) {
        return "The workload is too large to simulate safely.";
    }

    return null;
}

function validateAging() {
    if (
        !validateInteger(elements.agingInterval.value, 1) ||
        !validateInteger(elements.agingStep.value, 1)
    ) {
        return "Aging interval and improvement must be positive integers.";
    }

    return null;
}

function validateQuantum() {
    if (!validateInteger(elements.quantum.value, 1)) {
        return "Time quantum must be a positive integer.";
    }

    return null;
}

// Reset Simulation Results
function resetResults() {
    currentResult = null;

    elements.gantt.innerHTML = `
        <div class="empty">
            Run a simulation to generate the Gantt chart.
        </div>
    `;

    elements.legend.innerHTML = "";

    elements.metrics.innerHTML = `
        <tr>
            <td colspan="5" class="empty-cell">
                No simulation results yet.
            </td>
        </tr>
    `;

    $("mWait").textContent = "—";
    $("mTat").textContent = "—";
    $("mResp").textContent = "—";

    elements.cpu.textContent = "—";
    elements.wait.textContent = "—";
    elements.switches.textContent = "—";

    $("insight").textContent =
        "Choose an algorithm and run the simulation to view its performance insight.";

    $("compareArea").innerHTML =
        "Click “Compare all” to evaluate the same workload.";
}

// HTML Safety
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Generate the Next Available Process ID
function nextProcessId() {
    let number = 1;

    while (
        processes.some(
            process => process.id.toLowerCase() === `p${number}`.toLowerCase()
        )
    ) {
        number++;
    }

    return `P${number}`;
}

// Process Management
function renderProcesses() {
    elements.rows.innerHTML = "";

    processes.forEach((process, index) => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(process.id)}</td>
            <td>${process.arrival}</td>
            <td>${process.burst}</td>
            <td>${process.priority}</td>
            <td>
                <button
                    class="remove-process"
                    data-index="${index}"
                    type="button">
                    Remove
                </button>
            </td>
        `;

        elements.rows.appendChild(row);
    });

    elements.count.textContent = processes.length;
    elements.badge.textContent = `${processes.length} PROCESSES`;
}

function removeProcess(index) {
    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= processes.length
    ) {
        return;
    }

    processes.splice(index, 1);

    elements.pid.value = nextProcessId();

    renderProcesses();
    resetResults();
}

// Add Process
$("addBtn").addEventListener("click", () => {
    const id = elements.pid.value.trim();
    const arrival = Number(elements.arrival.value);
    const burst = Number(elements.burst.value);
    const priority = Number(elements.priority.value);

    if (!id) {
        alert("Please enter a Process ID.");
        return;
    }

    if (
        processes.some(
            process => process.id.toLowerCase() === id.toLowerCase()
        )
    ) {
        alert("This Process ID already exists.");
        return;
    }

    if (
        !validateInteger(elements.arrival.value) ||
        !validateInteger(elements.burst.value, 1) ||
        !validateInteger(elements.priority.value, 1)
    ) {
        alert("Please enter valid positive integer values.");
        return;
    }

    const newProcess = {
        id,
        arrival,
        burst,
        priority
    };

    const error = validateWorkload([
        ...processes,
        newProcess
    ]);

    if (error) {
        alert(error);
        return;
    }

    processes.push(newProcess);

    elements.pid.value = nextProcessId();

    renderProcesses();
    resetResults();
});

// Remove Process
elements.rows.addEventListener("click", event => {
    const button = event.target.closest("[data-index]");

    if (button) {
        removeProcess(Number(button.dataset.index));
    }
});

// Load Sample Processes
$("sampleBtn").addEventListener("click", () => {
    processes = [
        { id: "P1", arrival: 0, burst: 24, priority: 3 },
        { id: "P2", arrival: 0, burst: 3, priority: 1 },
        { id: "P3", arrival: 0, burst: 3, priority: 2 }
    ];

    elements.pid.value = "P4";

    renderProcesses();
    resetResults();
});

// Clear All Processes
$("clearBtn").addEventListener("click", () => {
    processes = [];

    elements.pid.value = "P1";

    renderProcesses();
    resetResults();
});

// Scheduling Engine
function schedule(inputProcesses, algorithm, quantum, aging) {
    const list = inputProcesses.map((process, index) => ({
        ...process,
        originalIndex: index,
        remaining: process.burst,
        completion: 0,
        turnaround: 0,
        waiting: 0,
        response: null,
        firstStart: null,
        waitingTime: 0
    }));

    const ready = [];
    const timeline = [];
    const completed = new Set();

    let time = 0;
    let busyTime = 0;
    let contextSwitches = 0;
    let current = null;
    let slice = 0;
    let previousProcess = null;

    // Add newly arrived processes in arrival order
    function collectArrivals() {
        const arrivals = list
            .filter(process =>
                process.arrival <= time &&
                process.remaining > 0 &&
                !completed.has(process) &&
                process !== current &&
                !ready.includes(process)
            )
            .sort((a, b) =>
                a.arrival - b.arrival ||
                a.originalIndex - b.originalIndex
            );

        ready.push(...arrivals);
    }

    // Calculate effective priority using accumulated waiting time
    function effectivePriority(process) {
        if (
            !aging.enabled ||
            !["priority", "ppriority"].includes(algorithm)
        ) {
            return process.priority;
        }

        const levels = Math.floor(
            process.waitingTime / aging.interval
        );

        return Math.max(
            1,
            process.priority - levels * aging.step
        );
    }

    // Select the best process from the ready queue
    function chooseBestIndex() {
        if (!ready.length) return -1;

        if (algorithm === "sjf" || algorithm === "srtf") {
            return ready.reduce((best, process, index) => {
                return process.remaining <
                    ready[best].remaining
                    ? index
                    : best;
            }, 0);
        }

        if (
            algorithm === "priority" ||
            algorithm === "ppriority"
        ) {
            return ready.reduce((best, process, index) => {
                return effectivePriority(process) <
                    effectivePriority(ready[best])
                    ? index
                    : best;
            }, 0);
        }

        if (algorithm === "prr") {
            return ready.reduce((best, process, index) => {
                return process.priority <
                    ready[best].priority
                    ? index
                    : best;
            }, 0);
        }

        return 0;
    }

    function takeReady() {
        const index = chooseBestIndex();

        if (index < 0) return null;

        return ready.splice(index, 1)[0];
    }

    // Add or extend a Gantt chart segment
    function addSegment(process, start, end) {
        const last = timeline[timeline.length - 1];

        if (
            last &&
            last.id === process.id &&
            last.end === start
        ) {
            last.end = end;
            return;
        }

        timeline.push({
            id: process.id,
            start,
            end,
            color: colors[
                process.originalIndex % colors.length
            ]
        });
    }

    // Determine whether the running process must be interrupted
    function shouldPreempt() {
        if (!current || !ready.length) return false;

        const candidate = ready[chooseBestIndex()];

        if (algorithm === "srtf") {
            return candidate.remaining < current.remaining;
        }

        if (algorithm === "ppriority") {
            return effectivePriority(candidate) <
                effectivePriority(current);
        }

        if (algorithm === "prr") {
            return candidate.priority < current.priority;
        }

        return false;
    }

    // Check whether another process of the same priority is waiting
    function samePriorityWaiting() {
        return ready.some(
            process => process.priority === current.priority
        );
    }

    // Record process dispatch and context switches
    function switchProcess(nextProcess) {
        if (
            previousProcess !== null &&
            previousProcess !== nextProcess.id
        ) {
            contextSwitches++;
        }

        if (nextProcess.firstStart === null) {
            nextProcess.firstStart = time;
            nextProcess.response =
                time - nextProcess.arrival;
        }

        previousProcess = nextProcess.id;
    }

    // Main simulation loop
    while (completed.size < list.length) {
        if (time > MAX_SIMULATION_TIME) {
            throw new Error("Simulation time limit exceeded.");
        }

        collectArrivals();

        // Preemptive scheduling rules
        if (current && shouldPreempt()) {
            ready.push(current);
            current = null;
            slice = 0;
        }

        // Round Robin: rotate only when another process is ready
        if (
            current &&
            algorithm === "rr" &&
            slice >= quantum
        ) {
            if (ready.length > 0) {
                ready.push(current);
                current = null;
            }

            slice = 0;
        }

        // Priority + RR: rotate only within the same priority group
        if (
            current &&
            algorithm === "prr" &&
            slice >= quantum
        ) {
            if (samePriorityWaiting()) {
                ready.push(current);
                current = null;
            }

            slice = 0;
        }

        // Dispatch the next process
        if (!current) {
            current = takeReady();
            slice = 0;

            if (current) {
                switchProcess(current);
            }
        }

        // CPU Idle Handling
        if (!current) {
            const upcoming = list
                .filter(process =>
                    process.remaining > 0 &&
                    process.arrival > time
                )
                .map(process => process.arrival);

            if (!upcoming.length) {
                break;
            }

            const nextTime = Math.min(...upcoming);

            const last = timeline[timeline.length - 1];

            if (
                last &&
                last.id === "Idle" &&
                last.end === time
            ) {
                last.end = nextTime;
            } else {
                timeline.push({
                    id: "Idle",
                    start: time,
                    end: nextTime,
                    color: "#171717"
                });
            }

            time = nextTime;

            // Idle time separates two CPU execution periods
            previousProcess = null;

            continue;
        }

        // Execute one time unit
        const start = time;
        const end = time + 1;

        addSegment(current, start, end);

        current.remaining--;

        time++;
        busyTime++;
        slice++;

        // Update waiting time for every ready process
        ready.forEach(process => {
            process.waitingTime++;
        });

        // Process completion
        if (current.remaining === 0) {
            current.completion = time;

            current.turnaround =
                current.completion - current.arrival;

            current.waiting =
                current.turnaround - current.burst;

            completed.add(current);

            current = null;
            slice = 0;
        }
    }

    // Calculate average metrics
    const count = list.length;

    const average = key => count
        ? list.reduce(
            (sum, process) => sum + process[key],
            0
        ) / count
        : 0;

    return {
        timeline,
        processes: list,
        averageWaiting: average("waiting"),
        averageTurnaround: average("turnaround"),
        averageResponse: average("response"),
        cpuUtilization: time
            ? busyTime / time * 100
            : 0,
        contextSwitches,
        busyTime,
        endTime: time
    };
}

// Algorithm Selection
elements.algorithm.addEventListener("click", event => {
    const button = event.target.closest("[data-alg]");

    if (!button) return;

    const algorithm = button.dataset.alg;

    if (!algorithmNames[algorithm]) return;

    selectedAlgorithm = algorithm;

    elements.algorithm.querySelectorAll(".alg").forEach(item => {
        item.classList.toggle(
            "selected",
            item.dataset.alg === selectedAlgorithm
        );
    });

    const isRoundRobin =
        ["rr", "prr"].includes(selectedAlgorithm);

    elements.quantum.disabled = !isRoundRobin;

    $("algoBadge").textContent =
        algorithmNames[selectedAlgorithm];

    resetResults();
});

// Render Simulation Results
function renderResult(result) {
    currentResult = result;

    elements.gantt.innerHTML = "";
    elements.legend.innerHTML = "";
    elements.metrics.innerHTML = "";

    const totalTime = Math.max(result.endTime, 1);

    // Render Gantt chart
    result.timeline.forEach(segment => {
        const width =
            (segment.end - segment.start) /
            totalTime * 100;

        const block = document.createElement("div");

        block.className = "gantt-block";
        block.style.width = `${width}%`;
        block.style.background = segment.color;

        block.innerHTML = `
            <strong>${escapeHTML(segment.id)}</strong>
            <span>${segment.start}–${segment.end}</span>
        `;

        elements.gantt.appendChild(block);
    });

    // Render process legend without duplicates
    const displayedProcesses = new Set();

    result.timeline.forEach(segment => {
        if (
            segment.id === "Idle" ||
            displayedProcesses.has(segment.id)
        ) {
            return;
        }

        displayedProcesses.add(segment.id);

        const item = document.createElement("span");

        item.dataset.process = segment.id;

        item.innerHTML = `
            <i style="background:${segment.color}"></i>
            ${escapeHTML(segment.id)}
        `;

        elements.legend.appendChild(item);
    });

    // Render process metrics
    result.processes.forEach(process => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(process.id)}</td>
            <td>${process.completion}</td>
            <td>${process.turnaround}</td>
            <td>${process.waiting}</td>
            <td>${process.response ?? 0}</td>
        `;

        elements.metrics.appendChild(row);
    });

    // Update average metrics
    $("mWait").textContent =
        result.averageWaiting.toFixed(2);

    $("mTat").textContent =
        result.averageTurnaround.toFixed(2);

    $("mResp").textContent =
        result.averageResponse.toFixed(2);

    elements.cpu.textContent =
        `${result.cpuUtilization.toFixed(1)}%`;

    elements.wait.textContent =
        result.averageWaiting.toFixed(2);

    elements.switches.textContent =
        result.contextSwitches;

    $("algoBadge").textContent =
        algorithmNames[selectedAlgorithm];

    $("insight").textContent =
        `Using ${algorithmNames[selectedAlgorithm]}, the average waiting time is ${result.averageWaiting.toFixed(2)} time units and CPU utilization is ${result.cpuUtilization.toFixed(1)}%.`;
}

// Run Simulation
elements.run.addEventListener("click", () => {
    const workloadError = validateWorkload(processes);
    const quantumError = validateQuantum();
    const agingError = validateAging();

    const error = workloadError || quantumError || agingError;

    if (error) {
        alert(error);
        return;
    }

    try {
        const result = schedule(
            processes,
            selectedAlgorithm,
            Number(elements.quantum.value),
            agingConfig()
        );

        renderResult(result);
    } catch (error) {
        alert(`Simulation error: ${error.message}`);
    }
});

// Compare All Algorithms
elements.compare.addEventListener("click", () => {
    const workloadError = validateWorkload(processes);
    const quantumError = validateQuantum();
    const agingError = validateAging();

    const error = workloadError || quantumError || agingError;

    if (error) {
        alert(error);
        return;
    }

    const algorithms = [
        "fcfs",
        "sjf",
        "srtf",
        "rr",
        "priority",
        "ppriority",
        "prr"
    ];

    try {
        const quantum = Number(elements.quantum.value);

        const results = algorithms.map(algorithm => ({
            algorithm,
            result: schedule(
                processes,
                algorithm,
                quantum,
                agingConfig()
            )
        }));

        $("compareArea").innerHTML = `
            <h3>Algorithm Comparison</h3>

            <div class="tablewrap">
                <table>
                    <thead>
                        <tr>
                            <th>Algorithm</th>
                            <th>Avg Waiting</th>
                            <th>Avg Turnaround</th>
                            <th>Avg Response</th>
                            <th>CPU Usage</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${results.map(item => `
                            <tr>
                                <td>${algorithmNames[item.algorithm]}</td>
                                <td>${item.result.averageWaiting.toFixed(2)}</td>
                                <td>${item.result.averageTurnaround.toFixed(2)}</td>
                                <td>${item.result.averageResponse.toFixed(2)}</td>
                                <td>${item.result.cpuUtilization.toFixed(1)}%</td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        alert(`Comparison error: ${error.message}`);
    }
});

// Priority Aging Controls
elements.agingEnabled.addEventListener(
    "change",
    () => {
        updateAgingUI();
        resetResults();
    }
);

elements.agingInterval.addEventListener(
    "change",
    resetResults
);

elements.agingStep.addEventListener(
    "change",
    resetResults
);

// Quantum Changes
elements.quantum.addEventListener(
    "change",
    resetResults
);

// Priority Aging Demonstration
$("agingBtn").addEventListener("click", () => {
    const error = validateAging();

    if (error) {
        alert(error);
        return;
    }

    const config = agingConfig();

    $("agingResult").classList.remove("hidden");

    $("agingResult").textContent = config.enabled
        ? `Priority Aging is enabled. Every ${config.interval} time units, waiting processes improve their priority by ${config.step} level(s).`
        : "Priority Aging is currently disabled.";
});

// Initial Application Setup
renderProcesses();
updateAgingUI();

elements.algorithm.querySelectorAll(".alg").forEach(button => {
    button.classList.toggle(
        "selected",
        button.dataset.alg === selectedAlgorithm
    );
});

elements.quantum.disabled =
    !["rr", "prr"].includes(selectedAlgorithm);

$("algoBadge").textContent =
    algorithmNames[selectedAlgorithm];

elements.pid.value = nextProcessId();

resetResults();
