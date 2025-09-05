// add conversions to display table this.At(ounce | etc)

// =========================
// Conversion Dictionary
// =========================
const materialWeights = {
    kg: 1, kilogram: 1,
    g: 0.001, gram: 0.001,
    mg: 0.000001, milligram: 0.000001,
    ton: 1000, tonne: 1000,
    lb: 0.4536, pound: 0.4536,
    m3_concrete: 2400,   // 1 cubic meter of concrete ≈ 2400kg
    m3_steel: 7850,      // 1 cubic meter of steel ≈ 7850kg
    m3_wood: 600,        // 1 cubic meter of wood ≈ 600kg
    m2_glass: 25,        // 1 square meter of glass sheet ≈ 25kg
};

// =========================
// Unit Conversion
// =========================
function toKg(str) {
    if (!isNaN(Number(str))) return Number(str);

    let nums = str.match(/[\d\/\.]+/)[0];
    if (nums.includes("/")) {
        let [a, b] = nums.split("/").map(Number);
        nums = a / b;
    }

    let unitMatch = str.match(/[A-Za-z_]+$/);
    if (!unitMatch) return Number(nums);

    let identity = unitMatch[0].toLowerCase();
    return Number(nums) * materialWeights[identity];
}

// =========================
// Material Batch
// =========================
class MaterialBatch {
    name;
    total = 0;
    constituents = {};

    constructor(name = "Default Material Batch") {
        this.name = name;
    }

    add(material, amount) {
        let weight = toKg(amount);
        this.constituents[material] = (this.constituents[material] || 0) + weight;
        this.total += weight;
        return this;
    }

    at(total) {
        total = toKg(total);
        let batch = new MaterialBatch(this.name);
        for (let [mat, qty] of Object.entries(this.constituents)) {
            batch.add(mat, (total / this.total) * qty);
        }
        return batch;
    }
}

// =========================
// Project (Solution)
// =========================
class Project {
    name;
    totalKg = 0;
    batches = {};

    constructor(name = "Construction Project") {
        this.name = name;
    }

    addBatch(batch) {
        let identifier = this.batches[batch.name]
            ? `${batch.name}_${Object.keys(this.batches).length + 1}`
            : batch.name;
        this.batches[identifier] = batch;
        this.totalKg += batch.total;
    }

    get constituents() {
        return [...new Set(
            Object.values(this.batches).flatMap(b => Object.keys(b.constituents))
        )];
    }

    get total() {
        return Object.values(this.batches).reduce((acc, cur) => acc + cur.total, 0);
    }

    // =========================
    // Detailed Reporting
    // =========================
    breakdown(projectSize = "10 ton") {
        projectSize = toKg(projectSize);
        if (Math.abs(this.totalKg - this.total) > 0.0001) {
            throw new Error(
                `Mismatch in totals — expected ${this.total}, got ${this.totalKg}`
            );
        }

        let totals = {};
        for (let [batchName, batch] of Object.entries(this.batches)) {
            for (let [mat, qty] of Object.entries(batch.constituents)) {
                totals[mat] = (totals[mat] || 0) + qty;
            }
        }

        return {
            summary: {
                project: this.name,
                totalKg: this.totalKg,
                totalTons: (this.totalKg / 1000).toFixed(2),
                numBatches: Object.keys(this.batches).length,
                uniqueMaterials: this.constituents.length,
            },
            batches: Object.entries(this.batches).map(([name, batch]) => ({
                name,
                totalKg: batch.total * 100000,
                materials: batch.constituents
            })),
            materials: Object.entries(totals).map(([name, total]) => ({
                material: name,
                totalKg: total * 100000,
                pct: ((total / this.totalKg) * 100).toFixed(2),
                equivalents: this.equivalentConversions(total),
                scaledToProject: ((projectSize * total) / this.totalKg).toFixed(2) + "kg"
            }))
        };
    }

    // Utility: Convert one material weight into multiple equivalents
    equivalentConversions(weightKg) {
        return {
            tons: (weightKg / 1000).toFixed(2),
            lbs: (weightKg / 0.4536).toFixed(2),
            kg: weightKg.toFixed(2), 
            ounce: (weightKg / 33.33333333333333).toFixed(2),
            liter: weightKg,
            gallon: (weightKg / 3.7854118).toFixed(2),
            gram: (weightKg * 1000)
        };
    }

    // Utility: Sort materials by total weight
    sortByWeight(projectSize = "10 ton") {
        let mats = this.breakdown(projectSize).materials;
        return mats.sort((a, b) => b.totalKg - a.totalKg);
    }

    // Utility: Get top N materials
    getTopMaterials(n = 3) {
        return this.sortByWeight().slice(0, n);
    }

    // String output for quick CLI reporting
    report(projectSize = "10 ton") {
        let data = this.breakdown(projectSize);

        console.log("=== PROJECT SUMMARY ===");
        console.log(`Project: ${data.summary.project}`);
        console.log(`Total Weight: ${data.summary.totalKg}kg (${(data.summary.totalKg / 3.7854118)} gallons)`);
        console.log(`Batches: ${data.summary.numBatches}`);
        console.log(`Unique Materials: ${data.summary.uniqueMaterials}`);
        console.log("");

        console.log("=== BATCH BREAKDOWN ===");
        data.batches.forEach(b => {
            console.log(`- ${b.name}: ${(b.totalKg/100).toFixed(2)}g`);
            Object.entries(b.materials).forEach(([mat, qty]) => {
                console.log(`   • ${mat}: ${(qty*1000000).toFixed(2)}mg`);
            });
        });
        console.log("");

        console.log("=== MATERIALS BREAKDOWN ===");
        data.materials.forEach(m => {
            console.log(`${m.material}: ${m.totalKg.toFixed(2) / 100}g (${m.pct}%)`);
            console.log(`   Equivalents: ${m.equivalents.gallon} gallons, ${m.equivalents.liter} liters, ${m.equivalents.ounce} ounces`);
            console.log(`   Scaled to project size: ${m.scaledToProject}`);
        });
    }
}

// =========================
// Example Usage
// =========================
let b = new MaterialBatch("test")
    .add("FD&C Blue 1", "1 mg")
    .add("Water", "994 g")
    .add("Glycerin", "729 g")
    .add("Citric Acid", "14 g")
    .add("Ascorbic Acid", "2 g")
    .add("Edetate Disodium", ".5 g")
    .add("Saccharic Sodium", "2 g")
    .add("Sodium Benzoate", "1 g")
    .add("Sodium Citrate", "7 g")
    .add("PropylParaben", ".7 g")
    .add("MethylParaben", "3 g")
    .add("Sugar", "4 lb")
let c = new MaterialBatch("Everclear")
    .add("Ethanol", "95 g")
    .add("Water", "5 g")
    .at("265 g");
let d = new MaterialBatch("Actives")
    .add("Codeine Phosphate", "7.568 g")
    .add("Promethazine Hydrochloride", "4.73 g");


let project = new Project("Quagen-1");
project.addBatch(b);
project.addBatch(c);
project.addBatch(d);

// Show full breakdown
project.report("50 ton");
