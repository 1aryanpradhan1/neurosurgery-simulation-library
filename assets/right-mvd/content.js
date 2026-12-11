const sources = {
    technique: ['Sindou M, Son C, Brinzeu A. How I do it: microvascular decompression for classical trigeminal neuralgia by arterial compression. Acta Neurochir (2026).', 'https://doi.org/10.1007/s00701-026-06957-6'],
    atlas: ['Cohen-Gadol A. Microvascular Decompression for Trigeminal Neuralgia. The Neurosurgical Atlas.', 'https://www.neurosurgicalatlas.com/volumes/cranial-nerve-compression-syndromes/trigeminal-neuralgia/microvascular-decompression-for-trigeminal-neuralgia'],
    selection: ['Bendtsen L et al. European Academy of Neurology guideline on trigeminal neuralgia. Eur J Neurol (2019).', 'https://doi.org/10.1111/ene.13950'],
    outcome: ['Barker FG II et al. The long-term outcome of microvascular decompression for trigeminal neuralgia. N Engl J Med (1996).', 'https://doi.org/10.1056/NEJM199604253341701'],
    video: ['Morales-Valero SF, Tabor JK, Moliterno J. Microvascular decompression for treatment of simultaneous arterial and venous conflict causing trigeminal neuralgia. Oper Neurosurg (2023).', 'https://doi.org/10.1227/ons.0000000000000847']
};
const overviewCitations = ['technique', 'atlas', 'selection', 'outcome', 'video'];

function makeSteps(sling) {
    const out = [];
    function add(id, title, summary, detail, figure, panel, refs = ['technique'], clip = null) {
        out.push({ id, title, summary, detail, figure, panel, refs, clip });
    }
    add('plan', 'Localize the symptomatic root',
        'Trace right CN V from the lateral pons toward Meckel’s cave on high-resolution MRI. Compare the symptomatic nerve contour with the contralateral side to confirm a concordant neurovascular conflict.',
        'Heavily T2-weighted cisternal sequences show CSF around the trigeminal root, while angiographic sequences distinguish adjacent arteries. Incidental contact is common, so side, facial pain distribution, and focal root deformation must align. Rotate the 3D model to relate the cisternal segment to the pons and petrous apex, then compare the conflict patterns in Figure 1 (A–D).',
        1, 'A–D · conflict patterns', ['selection', 'technique'], 60);
    add('position', 'Expose the right retromastoid region',
        'Position the patient with the right retromastoid region uppermost and a modest contralateral head turn. Clear the upper shoulder from the microscope axis while preserving jugular venous outflow.',
        'Lateral positioning brings the right mastoid and suboccipital surface into a comfortable working angle without extreme neck twist. In the 3D model, adjust Contralateral Rotation, Extension, and Lateral Flexion under Layers & View to see how head pose shifts the retromastoid window relative to the surgeon’s view. Compare with the lateral setup in Figure 2 (A).',
        2, 'A · lateral positioning');
    add('mark', 'Mark the incision behind the ear',
        'Palpate the mastoid tip and superior nuchal line behind the right ear. Mark a slightly oblique retroauricular incision centered over the planned high retrosigmoid opening.',
        'Surface landmarks estimate the underlying transverse–sigmoid junction, but sinus course varies between patients and should be verified on preoperative imaging. In the 3D model, the black ink mark sits on the retroauricular scalp over the planned bony corner and moves with the skin flap once incised. Compare the surface landmarks in Figure 2 (B).',
        2, 'B · surface landmarks');
    add('skin', 'Open the retroauricular scalp',
        'Divide the marked retroauricular scalp down through the subcutaneous tissue and galea. Separate the wound edges to expose the fascia covering the suboccipital musculature.',
        'The retroauricular scalp, deeper muscular fascia, and suboccipital muscles form distinct anatomical planes that will be reconstructed separately at closure. Watch the ink line split and curl back with the skin flap in the 3D model as the superficial opening develops. Compare the exposure context in Figure 2 (B–C).',
        2, 'B–C · exposure context', ['technique', 'atlas']);
    add('muscle', 'Elevate the suboccipital muscles',
        'Release the suboccipital muscle attachments subperiosteally over the right retromastoid bone. Expose the lateral bony margin cleanly while watching for bleeding from mastoid emissary channels.',
        'Subperiosteal elevation clears the asterion and retromastoid squama down to the bony surface so the craniectomy can hug the sinus junction. A mastoid emissary vein often crosses this plane directly into the sigmoid sinus; the regional atlas shows the major dural sinuses rather than small emissary channels. Compare with Figure 2 (C).',
        2, 'C · subperiosteal exposure');
    add('burr', 'Create the retrosigmoid burr hole',
        'Place the initial burr hole over the retromastoid bone just inferior to the transverse sinus and posterior to the sigmoid sinus. Identify the posterior fossa dura before enlarging the opening.',
        'The drill works at the outer bony table to establish a safe entry point behind the sigmoid knee. Because sinus location varies relative to external landmarks, transitioning gently to the inner table protects the venous wall. In the 3D model, the cyan drill indicates the entry site as the initial bony window opens. Compare with Figure 2 (C).',
        2, 'C · craniectomy');
    add('window', 'Develop the bony window',
        'Extend the retrosigmoid craniectomy superiorly and laterally to skeletonize the transverse–sigmoid sinus corner. A high lateral window creates a shallow, direct line of sight along the tentorium.',
        'The inferior border of the transverse sinus and the posterior border of the sigmoid sinus frame the working corner for CN V. Reaching this corner reduces the need to displace the cerebellum medially. Watch the bony aperture expand to reveal both blue venous sinus margins in the 3D model, and compare with Figure 2 (C).',
        2, 'C · sinus boundaries');
    add('cells', 'Inspect the mastoid margin',
        'Examine the lateral bony edge closely for opened mastoid air cells. Seal every exposed pneumatic tract thoroughly before opening the posterior fossa dura.',
        'Pneumatized mastoid air cells along the lateral retrosigmoid edge communicate with the middle ear and Eustachian tube. Leaving even a small tract unsealed creates a pathway for postoperative CSF rhinorrhea or otorrhea once the dura is opened. The 3D cutaway highlights the lateral inspection margin, while individual cell tracts lie below atlas resolution. Compare with Figure 2 (C).',
        2, 'C · bony margin, contextual');
    add('dura', 'Reflect the dural leaves',
        'Open the posterior fossa dura inside the bony window and reflect its leaves toward the transverse and sigmoid sinuses. Keep the reflected edges flat out of the microscope’s working axis.',
        'Reflecting a superior leaf toward the transverse sinus and a smaller lateral leaf toward the sigmoid sinus opens the supracerebellar corner without crowding the corridor. In the 3D model, toggle Before and After to see both dural leaves hinge open over the cerebellar hemisphere, and inspect the Operative Microscope inset. Compare with Figure 2 (C–D).',
        2, 'C–D · durotomy');
    add('csf', 'Release cisternal CSF',
        'Open a cisternal arachnoid plane to allow gentle egress of CSF. Wait for the cerebellum to relax away from the tentorium before advancing deeper into the corridor.',
        'Early CSF release is the primary maneuver that creates working room in the posterior fossa without fixed cerebellar retraction. In the 3D model, the superior cerebellar surface settles downward as stage progress advances, widening the infratentorial space beneath the tentorium. Fluid pressure is not simulated. Compare with Figure 2 (D).',
        2, 'D · supracerebellar exposure');
    add('corridor', 'Follow the tentorial surface',
        'Advance the microscope line of sight forward along the superior cerebellar surface beneath the tentorium toward the petrous ridge. Identify the superior petrosal venous complex at the edge of the corridor.',
        'The supracerebellar infratentorial trajectory leads directly to CN V while keeping instruments superior to the facial and vestibulocochlear complex. Lateral traction on the cerebellum can stretch CN VIII even when the target is the trigeminal root. Compare the corridor and venous landmarks in the Operative Microscope inset with Figure 2 (D–E).',
        2, 'D–E · corridor and venous landmarks', ['technique', 'atlas']);
    add('arachnoid', 'Release the arachnoid over CN V',
        'Sharply dissect the arachnoid bands shrouding the trigeminal root and neighboring vessels. Preserve the main superior petrosal venous drainage while freeing the operative corridor.',
        'Thickened arachnoid membranes can tether the cerebellum to the petrosal vein and obscure the true site of vascular indentation along CN V. Sharp dissection releases these adhesions without transmitting traction to the bridging vein. In the 3D model, watch the translucent arachnoid veil clear over the root, and compare Figure 3 (A) with the 5:18 comparison video frame.',
        3, 'A · arachnoid release', ['technique', 'atlas'], 318);
    add('inspect', 'Inspect the cisternal nerve',
        'Follow right CN V circumferentially from its pontine root entry zone to the porus trigeminus. Inspect both superior and inferior surfaces for additional arterial or venous conflicts.',
        'A prominent proximal vessel can conceal a second distal artery or a compressing vein along the same root. Complete circumferential inspection prevents incomplete decompression. Orbit the Operative Microscope inset around CN V in the 3D model, and compare the conflict sites in Figure 1 (A–D) with the 5:03 comparison case frame showing a duplicated SCA.',
        1, 'A–D · alternative conflict sites', ['technique', 'video'], 303);
    add('identify',
        sling ? 'Identify the superior SCA loop' : 'Identify the inferior AICA loop',
        sling
            ? 'Identify the superior cerebellar artery loop indenting the upper aspect of right CN V. Trace the loop toward its branches and perforators before attempting mobilization.'
            : 'Identify the anterior inferior cerebellar artery loop compressing the inferior aspect of right CN V. Trace the vessel far enough to assess branch tension and available mobility.',
        sling
            ? 'The superior cerebellar artery is the most frequent arterial offender and typically approaches CN V from superomedially. Tracing its parent trunk and small brainstem branches establishes whether the loop can be mobilized cleanly beneath the tentorium. Inspect the contact zone in the Operative Microscope inset and compare with Figure 3 (C).'
            : 'An inferior AICA loop often carries short perforating branches that restrict how far the artery can be transposed away from the nerve. Recognizing this anatomical limit early guides selection of PTFE interposition. Inspect the inferior contact zone in the Operative Microscope inset and compare with Figure 4 (A and C).',
        sling ? 3 : 4, sling ? 'C · superomedial SCA conflict' : 'A and C · inferior AICA conflict');
    add('mobilize',
        sling ? 'Mobilize the SCA superiorly' : 'Develop a plane beneath the nerve',
        sling
            ? 'Free the SCA loop from its arachnoid tethers and gently elevate it superiorly toward the tentorium. Watch the arterial curve and branch origins as clearance opens.'
            : 'Divide the arachnoid tethers binding the AICA to the inferior trigeminal root and gently widen the interval between them. Keep displacement within the natural slack of the arterial branches.',
        sling
            ? 'Complete arachnoid release lets the SCA lift superiorly in a smooth, unkinked curve rather than snapping back onto CN V. Use the Stage Progress slider or Before/After toggle in the 3D model to watch the forceps elevate the loop away from the root, and compare with Figure 3 (D–F).'
            : 'Because short branches constrain wide transposition, gentle mobilization aims to create a clean, tension-free pocket beneath CN V without stretching perforators. Use the Stage Progress slider or Before/After toggle in the 3D model to compare the compressed and released states, and compare with Figure 4 (D–E).',
        sling ? 3 : 4, sling ? 'D–F · SCA mobilization' : 'D–E · limited AICA mobility');
    add('implant',
        sling ? 'Seat the subtentorial sling' : 'Interpose the PTFE pledget',
        sling
            ? 'Support the elevated SCA loop with a PTFE sling anchored beneath the tentorium. Keep the sling’s bearing surface off the trigeminal root so the nerve remains completely free.'
            : 'Place a tailored PTFE pledget in the interval between the relaxed AICA loop and right CN V. Release the instrument and confirm that the nerve contour remains undeformed.',
        sling
            ? 'Transposition suspends the offending SCA away from CN V so no prosthetic material rests directly against the sensory root. In Figure 3 (B and F–H), the authors also place a knitted PTFE buttress near the venous complex; the 3D model separates the sling and buttress clearly from the nerve.'
            : 'A compact PTFE pledget maintains separation when branch length prevents transposition, whereas an oversized implant can transmit pulsation or distort the root. Compare the interposed pledget in the Operative Microscope inset with Figure 4 (B and F) and the 5:42 comparison video frame.',
        sling ? 3 : 4, sling ? 'B and F–H · subtentorial support' : 'B and F · PTFE interposition',
        sling ? ['technique'] : ['technique', 'video'], sling ? null : 342);
    add('check', 'Reinspect the decompression',
        'Reinspect the entire visible cisternal trigeminal root after withdrawing the microinstruments. Verify nerve clearance, an untwisted arterial course, intact venous drainage, and hemostasis.',
        'Releasing instruments lets vessels settle into their true resting positions, which can reveal subtle re-contact or arterial kinking that was masked during manipulation. Orbit the Operative Microscope inset to check every surface of CN V, and compare with the final decompression views in Figure ' + (sling ? '3 (G–H)' : '4 (F)') + (sling ? '.' : ' and the 6:57 comparison frame.'),
        sling ? 3 : 4, sling ? 'G–H · final SCA position' : 'F · final AICA position', ['technique', 'atlas'], sling ? null : 417);
    add('dural-repair', 'Reapproximate the dura',
        'Return the superior and lateral dural leaves to the bony window and close the posterior fossa dura watertight. Augment with a graft if the edges cannot approximate without tension.',
        'Posterior fossa CSF pressure makes a watertight dural barrier essential before closing superficial layers. Re-examine the lateral mastoid edge at the same time so both dural and air-cell routes for CSF escape are sealed. Watch the dural leaves return over the cerebellum in the 3D model and compare with Figure 2 (C–D).',
        2, 'C–D · dural anatomy, closure context');
    add('bone-repair', 'Address the craniectomy defect',
        'Cover the dural repair and reconstruct the retromastoid bony defect. Restoring the contour protects the posterior fossa dura and reduces soft-tissue adherence.',
        'Reconstruction techniques vary across centers—the comparison recording uses cement cranioplasty while the technical note describes bone-dust packing over the defect. In the 3D model, the reconstructed retromastoid contour seats cleanly inside the bony window. Compare the defect context in Figure 2 (C).',
        2, 'C · defect location, closure context', ['technique', 'video']);
    add('fascia-close', 'Close muscle and fascia',
        'Return the suboccipital muscle layer over the bony reconstruction and reapproximate the deep fascia in a tight, layered closure. Eliminate dead space before closing the skin.',
        'Layered muscular and fascial reapproximation supports the dural repair and helps prevent a postoperative pseudomeningocele. Watch the retroauricular fascia and suboccipital muscle return over the bony contour in the 3D model, and compare the soft-tissue planes in Figure 2 (B–C).',
        2, 'B–C · soft-tissue planes, closure context', ['atlas', 'technique']);
    add('skin-close', 'Close the retroauricular wound',
        'Bring the retroauricular scalp edges together cleanly and confirm hemostasis. Immediately assess trigeminal sensation, corneal reflex, facial movement, hearing, and wound integrity after awakening.',
        'Closing the scalp completes the multilayer barrier, while the bedside neurological exam confirms preservation of CN V, VII, and VIII. Long-term series show durable pain relief in most well-selected patients alongside a measurable late recurrence rate, making structured follow-up essential. Compare the wound location in Figure 2 (B).',
        2, 'B · wound location, closure context', ['atlas', 'technique', 'outcome']);
    return out;
}

const residentLessons = {
    plan: [
        'CN V exits the mid-lateral pons and crosses the prepontine cistern anteriorly toward the porus trigeminus and Meckel’s cave. High-resolution T2 MRI outlines the nerve in bright CSF, while angiographic images separate arterial loops from adjacent veins. Incidental vascular contact appears frequently on asymptomatic sides, so clinical localization matters as much as imaging. Match the patient’s trigger zones and facial pain side to focal nerve indentation or distortion on the scan.',
        'Surgical candidacy depends on separating classical trigeminal neuralgia from secondary causes such as cerebellopontine angle tumors or demyelinating plaques, and from atypical facial pain syndromes. Confirm an adequate trial or documented intolerance of first-line sodium-channel blockers before offering decompression. On MRI, distinguish simple abutment from true root displacement, flattening, or atrophy, and check whether multiple vessels contact the nerve along its cisternal course so no secondary offender is overlooked.'
    ],
    position: [
        'Lateral positioning places the right retromastoid region at the highest point of the field so the surgeon looks naturally along the tentorial surface. A modest contralateral head turn opens the angle behind the ear and clears the upper shoulder from the microscope trajectory. Excessive neck flexion or rotation compresses the internal jugular vein, which raises intracranial venous pressure and makes the cerebellum swell into the corridor.',
        'Evaluate head fixation and shoulder clearance together before draping, because a mastoid that looks accessible at skin level can still leave the shoulder obstructing the subtentorial instrument arc. Balance venous drainage against comfortable microscope angulation, especially in patients with short necks or limited cervical mobility. State which positional adjustment you would make if the cerebellum appears persistently full before blaming intradural pathology.'
    ],
    mark: [
        'The mastoid process, external auditory meatus, and superior nuchal line orient the retroauricular incision on the scalp surface. The transverse sinus runs roughly along the superior nuchal line, and the sigmoid sinus turns inferiorly behind the mastoid groove. Marking an oblique line behind the ear centers the exposure over their junction while preserving enough soft tissue on both sides for a multilayer closure.',
        'External bony landmarks such as the asterion correlate inconsistently with the exact transverse–sigmoid junction across patients. Verify sinus height, sigmoid depth, and mastoid pneumatization on preoperative imaging before committing to the skin mark. An incision placed too low or too medial forces steeper cerebellar retraction later, whereas one placed too anteriorly risks entering the mastoid body and complicates watertight closure.'
    ],
    skin: [
        'Retroauricular scalp layers include skin, subcutaneous tissue, galea, and the deeper fascia investing the suboccipital muscles. Vessels within the dense subcutaneous layer bleed briskly when divided, while the occipital artery and greater occipital nerve travel nearby in the posterior scalp. Keeping the incision clean and perpendicular to the skin preserves viable wound edges and makes each deeper layer easier to recognize during closure.',
        'Distinguish the superficial galea from the deeper muscular fascia early so you preserve a reliable structural layer for watertight closure. A scalp opening that drifts off the intended bony axis narrows instrument angulation at the depth of CN V even if the craniectomy itself is placed accurately. Control scalp edge bleeding without excessive thermal injury that could impair retroauricular wound healing.'
    ],
    muscle: [
        'The splenius capitis, semispinalis capitis, and sternocleidomastoid attachments insert across the mastoid and suboccipital squama. Elevating these muscles subperiosteally exposes bare retromastoid bone while keeping the muscular cuff intact for reapproximation. A mastoid emissary vein frequently exits the bone along the lateral edge of this exposure and connects directly to the sigmoid sinus.',
        'Anticipate mastoid emissary venous bleeding along the lateral subperiosteal plane and distinguish it immediately from muscular bleeding. Packing bone wax gently into the osseous foramen controls emissary bleeding without compressing the underlying sigmoid sinus, whereas blind coagulation risks propagating thermal injury or air embolism. Verify that soft-tissue retraction clears the lateral bony edge before bringing in the drill.'
    ],
    burr: [
        'The retrosigmoid burr hole starts over the occipital squama just posterior to the sigmoid sinus and inferior to the transverse sinus. Drilling through the outer table, diploe, and inner table reveals the pale posterior fossa dura beneath. Identifying the dural plane safely at this initial opening establishes the depth reference for all subsequent bone removal toward the venous sinuses.',
        'Because sinus position varies relative to the asterion, treat the initial burr hole as a controlled localization step rather than rushing directly onto the sinus groove. Unexpected venous bleeding at the inner table signals proximity to the transverse or sigmoid sinus and requires immediate transition to careful bone thinning, hemostatic matrix, and angled Kerrison work rather than aggressive cutting.'
    ],
    window: [
        'Extending the craniectomy upward to the inferior border of the transverse sinus and laterally to the posterior border of the sigmoid sinus creates the high retrosigmoid corner. Looking through this corner directs the microscope over the upper cerebellum rather than across its lateral convexity. Even a few millimeters of residual lateral bone can block the line of sight to the petrous ridge.',
        'Adequate lateral and superior bone removal is what replaces fixed cerebellar retraction during trigeminal MVD. If residual bone overhangs the sigmoid or transverse margin, the surgeon is tempted to push the cerebellum medially, increasing traction on CN VII and VIII. Judge when the blue sinus edges are sufficiently exposed without over-skeletonizing a thin venous wall.'
    ],
    cells: [
        'The mastoid temporal bone contains air-filled pneumatic cells that communicate directly with the middle ear cavity and Eustachian tube. Extending the lateral retrosigmoid opening toward the sigmoid sinus frequently opens these honeycomb-like tracts along the bony margin. Inspecting and sealing every exposed cell with bone wax before opening the dura closes off this extracranial escape route.',
        'Distinguish bleeding cancellous diploe from smooth-walled aerated mastoid tracts along the lateral craniectomy edge. Unsealed air cells remain a leading cause of postoperative CSF rhinorrhea via the Eustachian tube even when the dural suture line looks intact. Plan to re-inspect and re-wax the lateral bony margin again during closure after intradural irrigation.'
    ],
    dura: [
        'Opening the posterior fossa dura inside the retrosigmoid window reveals the arachnoid-covered cerebellar hemisphere beneath. Creating a superior leaf reflected toward the transverse sinus and a smaller lateral leaf reflected toward the sigmoid sinus keeps the dural edges flush against the bony margins. This wide, flat opening preserves an unobstructed path under the tentorium.',
        'Plan the dural cuts so the reflected leaves hug the sinus borders without kinking a venous sinus or tearing close to its wall, where primary suturing becomes difficult at closure. Leaving an overhanging dural cuff narrows the superior corridor and encourages cerebellar retraction. Keep the dura moist throughout the intradural phase so shrinkage does not prevent watertight reapproximation.'
    ],
    csf: [
        'The cerebellum initially fills the posterior fossa window right up to the tentorium and petrous bone. Opening a cisternal arachnoid membrane allows clear CSF to drain gradually into the suction, reducing posterior fossa volume. As the superior cerebellar surface settles downward under gravity, a natural corridor opens beneath the tentorium toward the trigeminal root.',
        'Patience during CSF drainage avoids the morbidity of fixed blade retraction on the cerebellum and brainstem. If the cerebellum remains tense despite cisternal opening, reassess head position, jugular venous outflow, anesthetic ventilation, and arachnoid egress before applying any mechanical displacement. Forceful retraction in a tight posterior fossa risks both cerebellar contusion and eighth-nerve traction.'
    ],
    corridor: [
        'Following the junction of the tentorium and petrous bone carries the microscope straight over the superior cerebellar surface to CN V. In this supracerebellar corridor, the superior petrosal venous complex bridges from the cerebellum to the superior petrosal sinus at the corridor margin. CN VII and VIII lie inferior to this path and should stay relaxed out of the line of traction.',
        'Keep the working axis high along the tentorial-petrous angle rather than drifting inferiorly across the lateral cerebellum. A more lateral or inferior vector transmits stretch directly onto the vestibulocochlear nerve and internal auditory artery, threatening postoperative hearing. Map the superior petrosal venous tributaries early so you know which bridging branches limit exposure.'
    ],
    arachnoid: [
        'Thick arachnoid trabeculae envelop CN V, the offending vessel, and the adjacent superior petrosal vein. Sharp dissection with microscissors divides these tethers cleanly so the cerebellum relaxes without pulling on the venous complex. Preserving the main superior petrosal vein maintains cerebellar venous outflow while opening a clear panoramic view of the trigeminal root.',
        'Distinguish an arachnoid tether from the thin wall of a bridging vein before cutting, because traction on an unreleased arachnoid sleeve can avulse the vein at the superior petrosal sinus. Although small venous tributaries are occasionally divided when case-specific anatomy demands it, routine preservation of the main petrosal venous drainage reduces the risk of cerebellar venous congestion or infarction.'
    ],
    inspect: [
        'The cisternal trigeminal root runs from the lateral pontine root entry zone forward to the dural opening of Meckel’s cave. Vascular compression can occur proximally near the pons, along the mid-cisternal segment, or distally near the porus trigeminus, and may involve arteries, veins, or both. Inspecting the entire nerve circumferentially ensures every point of distortion is identified.',
        'Do not stop exploring as soon as you see the first arterial loop. A proximal SCA loop can hide a second distal arterial branch, an inferior AICA loop, or a compressing transverse pontine vein indenting the opposite surface of the root. Document which surface of CN V is grooved or discolored so you can confirm true mechanical relief after decompression.'
    ],
    identify_interposition: [
        'In this branch, the anterior inferior cerebellar artery loops upward against the inferior aspect of right CN V. Tracing the AICA along its course reveals its small brainstem perforators and how much slack the vessel actually has. When short perforators tether the loop close to the pons, wide transposition is unsafe, making PTFE interposition the logical decompression strategy.',
        'Confirm that the inferior AICA loop truly accounts for the root indentation seen on MRI rather than representing an incidental neighbor while a superior vessel remains hidden. Assess perforator origin, arterial caliber, and vessel tortuosity before choosing between transposition and interposition. Forcing transposition on a tethered AICA risks perforator avulsion or brainstem ischemia.'
    ],
    identify_transposition: [
        'In this branch, the superior cerebellar artery descends from above to indent the superomedial surface of right CN V. Tracing the loop proximally and distally shows whether the artery has enough mobile length to be lifted toward the tentorium. Understanding the relationship between the main SCA trunk, its branches, and the petrosal vein guides safe elevation.',
        'Verify whether the SCA is single or duplicated, because a second branch often hugs the nerve just behind the dominant loop. Assess branch tension and perforator length before committing to subtentorial transposition. If mobilization threatens to kink the parent trunk or stretch a short brainstem perforator, pivot early to a tension-free interposition strategy.'
    ],
    mobilize_interposition: [
        'Dividing the remaining arachnoid bands around the inferior AICA frees the loop from the sensory root without pulling on CN V itself. Gentle microdissection opens a clean space beneath the nerve while staying strictly within the natural slack of the arterial branches. Keeping the nerve undisturbed minimizes postoperative facial numbness or corneal hypesthesia.',
        'Monitor the parent AICA and its perforating branches continuously as you separate the loop from the nerve. Over-mobilizing a tethered vessel can kink the artery at its turning point or blanch small brainstem branches. Stop widening the interval as soon as a compact, non-compressive pledget can seat cleanly without deforming either the artery or CN V.'
    ],
    mobilize_transposition: [
        'Sharp release of arachnoid tethers along the superior SCA loop allows the artery to lift smoothly upward toward the tentorial undersurface. Watching the entire arterial curve as it rises confirms that the vessel stays open and relaxed rather than folding sharply. Full release prevents the artery from springing back onto the trigeminal root once instruments are withdrawn.',
        'Judge arterial mobility after freeing all arachnoid bands rather than forcing the loop upward against resistance. Inspect both limbs of the elevated SCA for kinking, narrowing, or tension on brainstem perforators. If the loop rebounds aggressively toward CN V, verify whether an unreleased distal arachnoid band or an adjacent venous tether is pulling it back.'
    ],
    implant_interposition: [
        'A small, tailored PTFE pledget is placed gently into the interval between the relaxed AICA loop and the inferior surface of CN V. Its job is to maintain a permanent cushion so arterial pulsations no longer strike the sensory root. Keeping the pledget compact prevents the implant itself from indenting or crowding the nerve.',
        'Size and seat the PTFE pledget so it separates the vessel without bulging against CN V or migrating once CSF refills the cistern. An oversized or tightly wedged pledget can transmit arterial pulsation, deform the root, or contribute to delayed inflammatory granuloma and recurrent pain. Check that no stray Teflon fibers contact neighboring vessels or lower cranial nerves.'
    ],
    implant_transposition: [
        'In transposition, a PTFE sling cradles the elevated SCA loop and anchors it beneath the tentorium, holding the artery completely clear of CN V. Because the bearing surface sits under the tentorium rather than against the nerve, the sensory root remains untouched by prosthetic material. In the published technique, a small knitted PTFE buttress may also protect adjacent venous structures.',
        'Confirm that the sling supports the SCA along a smooth arc without pinching the lumen or slipping off the loop when the forceps release. Verify that anchoring to the tentorial surface avoids injury to the trochlear nerve along the tentorial edge and keeps all prosthetic material clear of the trigeminal root entry zone and adjacent perforators.'
    ],
    check: [
        'Once microinstruments are withdrawn, vessels and implants settle into their resting postoperative positions. Re-examining the full length of CN V from the pons to Meckel’s cave confirms clear separation, an unkinked artery, intact petrosal venous drainage, and a dry operative bed. Gentle warm irrigation clears blood products that could promote postoperative arachnoiditis.',
        'Verify three independent endpoints after removing every instrument: complete circumferential root clearance, unobstructed arterial flow without kinking or perforator stretch, and preserved venous drainage. Re-check the opposite surface of CN V for a newly apparent secondary conflict unmasked by vessel shift, and confirm hemostasis before beginning dural closure.'
    ],
    'dural-repair': [
        'Reapproximating the superior and lateral dural leaves restores the primary barrier holding CSF inside the posterior fossa. If dural shrinkage or proximity to a sinus prevents tension-free closure, a dural patch or autologous graft bridges the gap. Re-checking the mastoid margin at this stage ensures both intradural and bony escape routes are addressed.',
        'Treat posterior fossa dural closure as a high-pressure barrier repair rather than a routine step. Inspect every corner near the transverse–sigmoid junction where small pinholes commonly persist, and augment with graft and sealant when edges cannot meet cleanly. Re-wax any exposed mastoid air cells before closing the superficial layers.'
    ],
    'bone-repair': [
        'Covering the retrosigmoid craniectomy defect restores the smooth contour behind the ear and separates the dural repair from the overlying suboccipital musculature. Depending on institutional practice, surgeons use bone-dust packing, titanium mesh, or cranioplasty cement. Preventing muscle adherence to the dura also reduces postoperative occipital headache.',
        'Verify that the reconstruction sits flush without compressing the underlying transverse or sigmoid sinus or trapping a loose edge against the dural repair. Confirm that all exposed mastoid air cells along the lateral margin remain sealed before placing cranioplasty material, since a cosmetic plate over an unsealed cell tract does not stop CSF leakage.'
    ],
    'fascia-close': [
        'Closing the suboccipital muscles and their investing fascia in distinct layers eliminates dead space over the bony reconstruction. Tight fascial reapproximation provides a second structural barrier supporting the dural repair. Leaving a loose gap in this plane allows CSF or serosanguinous fluid to collect beneath the retroauricular scalp.',
        'A meticulous multilayer muscular and fascial closure is critical backup against postoperative pseudomeningocele and wound breakdown. If a fluctuant retroauricular collection enlarges during recovery, distinguish a simple seroma from an active CSF leak communicating across the dural repair before planning observation, pressure dressing, or re-exploration.'
    ],
    'skin-close': [
        'Bringing the retroauricular skin edges together completes the superficial barrier and protects the deeper closure from infection. Once the patient awakens, the targeted neurological exam tests trigeminal facial sensation, corneal reflex, facial symmetry, and ipsilateral hearing. Clear drainage from the wound or nose warrants prompt evaluation for CSF leak.',
        'Document baseline versus postoperative trigeminal sensation, corneal protection, facial nerve function, and hearing before discharge, because new numbness and persistent neuralgia carry different clinical implications. Counsel patients using long-term series data that durable pain relief is common after well-selected MVD, while delayed recurrence remains possible and warrants structured clinical follow-up.'
    ]
};

const residentStudy = {
    plan: [
        'Trace right CN V from the pons to Meckel’s cave and distinguish simple contact from root deformation.',
        'Defend why concordant clinical pain, medication failure, and MRI root distortion are all required before recommending MVD.'
    ],
    position: [
        'Adjust the Patient Position sliders and note how modest contralateral turn clears the shoulder.',
        'Explain how excessive neck flexion or rotation impairs jugular venous outflow and narrows the infratentorial corridor.'
    ],
    mark: [
        'Relate the mastoid tip and superior nuchal line to the retroauricular incision mark.',
        'Explain why preoperative imaging must refine surface landmarks like the asterion before committing to the skin mark.'
    ],
    skin: [
        'Identify the retroauricular skin, galea, and deeper muscular fascia as separate closure planes.',
        'Describe how an off-axis superficial opening constrains deep microscope angulation even with a well-placed craniectomy.'
    ],
    muscle: [
        'Follow subperiosteal muscle elevation to the lateral retromastoid margin where emissary veins emerge.',
        'Contrast safe bone-wax control of mastoid emissary bleeding with the risks of coagulation or air embolism near the sigmoid sinus.'
    ],
    burr: [
        'Locate the initial retrosigmoid burr hole inferior to the transverse sinus and posterior to the sigmoid sinus.',
        'State what immediate technical adjustment you make if brisk venous bleeding appears at the inner table.'
    ],
    window: [
        'Identify the transverse and sigmoid sinus borders framing the high retrosigmoid working corner.',
        'Explain how skeletonizing the sinus junction minimizes medial cerebellar displacement and protects CN VII and VIII.'
    ],
    cells: [
        'Locate the lateral mastoid margin where opened air cells can communicate with the middle ear.',
        'Explain why an unsealed mastoid air cell can produce postoperative CSF rhinorrhea despite an intact skin closure.'
    ],
    dura: [
        'Compare the superior and lateral dural leaves reflected toward the transverse and sigmoid sinuses.',
        'Explain how dural flap geometry balances sinus safety, corridor clearance, and tension-free watertight closure.'
    ],
    csf: [
        'Observe cerebellar settling after cisternal CSF release before any instrument reaches CN V.',
        'List the positional, venous, and anesthetic factors you check if the cerebellum remains full after opening the cistern.'
    ],
    corridor: [
        'Follow the supracerebellar infratentorial line of sight to CN V and note CN VII/VIII inferiorly.',
        'Explain why lateral cerebellar traction threatens hearing even when the surgical target is the trigeminal nerve.'
    ],
    arachnoid: [
        'Identify the arachnoid veil over CN V and the adjacent superior petrosal venous complex.',
        'Compare sharp arachnoid release with traction on a bridging vein, and explain the risk of petrosal vein avulsion.'
    ],
    inspect: [
        'Inspect both superior and inferior surfaces of CN V from the pons to the porus trigeminus.',
        'Explain why inspecting beyond the first arterial loop prevents missed secondary arterial or venous conflicts.'
    ],
    identify_interposition: [
        'Identify the inferior AICA loop against CN V and trace its branch proximity to the pons.',
        'Justify choosing PTFE interposition over transposition when short AICA perforators restrict arterial excursion.'
    ],
    identify_transposition: [
        'Identify the superior SCA loop indenting CN V and follow its course beneath the tentorium.',
        'Explain what arterial branch and perforator findings let you commit safely to subtentorial SCA transposition.'
    ],
    mobilize_interposition: [
        'Compare the AICA before and after releasing its arachnoid tether beneath CN V.',
        'Explain how you judge the safe limit of AICA displacement without kinking the parent vessel or stretching perforators.'
    ],
    mobilize_transposition: [
        'Compare the elevated SCA curve before and after releasing its arachnoid adhesions.',
        'Identify what findings would warn you that the mobilized SCA is kinked or tethered by an unreleased band.'
    ],
    implant_interposition: [
        'Observe how the compact PTFE pledget maintains separation without deforming CN V.',
        'Explain how an oversized or misplaced pledget can cause persistent pulsation, nerve distortion, or recurrent pain.'
    ],
    implant_transposition: [
        'Observe how the subtentorial PTFE sling holds the SCA clear while leaving CN V untouched.',
        'Compare the advantages of nerve-free transposition with the risks of sling slippage, arterial kinking, or tentorial-edge injury.'
    ],
    check: [
        'Inspect CN V, the decompressed artery, and the petrosal vein with instruments withdrawn.',
        'Name the three endpoints you verify separately after releasing instruments before beginning closure.'
    ],
    'dural-repair': [
        'Follow the superior and lateral dural leaves returning to seal the posterior fossa.',
        'Explain when primary dural approximation is inadequate and how you address both dural and mastoid CSF leak routes.'
    ],
    'bone-repair': [
        'Observe how the reconstructed retromastoid window restores the contour over the dura.',
        'Compare bone-dust packing and cement cranioplasty, and explain why bony coverage alone does not seal mastoid air cells.'
    ],
    'fascia-close': [
        'Trace layered closure of the suboccipital muscle and investing fascia over the defect.',
        'Explain how you differentiate a benign postoperative seroma from an expanding pseudomeningocele fed by a CSF leak.'
    ],
    'skin-close': [
        'Link the finished retroauricular closure to the immediate postoperative cranial nerve exam.',
        'Describe how you counsel a patient on durable relief versus late recurrence and which postoperative symptoms require urgent reassessment.'
    ]
};

const residentReview = {
    cells: [
        'Clear watery nasal drainage develops 3 days after right retrosigmoid MVD despite a dry retroauricular wound. What is the anatomic pathway?',
        'CSF escaping through an unsealed mastoid air cell along the lateral craniectomy edge enters the middle ear and drains down the Eustachian tube into the nasopharynx. Re-evaluate the mastoid margin and dural barrier rather than relying on the intact skin incision.'
    ],
    corridor: [
        'A patient awakens with new ipsilateral sensorineural hearing loss after trigeminal MVD. Which intraoperative mechanism is most likely?',
        'Lateral-to-medial cerebellar traction transmits stretch directly to the vestibulocochlear nerve and internal auditory artery inferior to the corridor. Emphasize a high transverse–sigmoid bony corner, early CSF drainage, and a supracerebellar trajectory.'
    ],
    arachnoid: [
        'What complication can follow avulsion or sacrifice of the main superior petrosal venous complex?',
        'Impaired cerebellar and brainstem venous outflow can produce delayed cerebellar edema or hemorrhagic venous infarction. Preserve the main petrosal venous drainage with sharp arachnoid dissection whenever possible.'
    ],
    implant_interposition: [
        'Typical shock-like facial pain recurs 18 months after PTFE interposition MVD. What mechanisms should you evaluate?',
        'Consider a missed secondary arterial or venous conflict, pledget migration or re-contact, and Teflon-induced compression or granuloma. Review high-resolution MRI against the original operative findings before planning re-operation or ablative therapy.'
    ],
    implant_transposition: [
        'Typical shock-like facial pain recurs after subtentorial SCA transposition. What mechanisms should you evaluate?',
        'Consider sling slippage with arterial re-contact, an overlooked second arterial or venous offender along the cisternal root, or scar tethering. Compare high-resolution follow-up MRI with the initial conflict site before choosing revision MVD or alternative therapy.'
    ]
};

function makeOverviewHtml() {
    const link = id => '<a target="_blank" rel="noopener noreferrer" href="' + sources[id][1] + '">' + ({
        technique: 'Sindou et al.',
        atlas: 'The Neurosurgical Atlas',
        selection: 'EAN guideline',
        outcome: 'Barker et al.',
        video: 'Morales-Valero et al.'
    })[id] + '</a>';
    return `<article class="clinical-overview" data-resident="junior">
  <h2>Right Trigeminal Microvascular Decompression</h2>
  <p>Microvascular decompression relieves classical trigeminal neuralgia by separating a compressing vessel from the cisternal segment of cranial nerve V while preserving facial sensation. Use this guide to build a clear mental map from the retroauricular scalp to the lateral pons. At each step, ask what layer you are crossing, what major sinus or cranial nerve sits nearby, and how the exposure opens the corridor.</p>
  <h3>Read the MRI before entering the corridor</h3>
  <p>Trace the symptomatic right trigeminal root on a heavily T2-weighted sequence from the lateral pons forward to Meckel’s cave, and pair it with angiographic images to distinguish adjacent arteries. Incidental vessel contact is common on asymptomatic sides, so facial pain distribution, side, and focal root distortion must agree before attributing symptoms to imaging. Rule out tumors and demyelinating plaques, and confirm first-line medical therapy with carbamazepine or oxcarbazepine (${link('selection')}).</p>
  <h3>Follow the layers from mastoid to pons</h3>
  <p>The retroauricular incision crosses skin, galea, fascia, and suboccipital muscle to expose the retromastoid bone. The transverse sinus forms the superior boundary of the bony window and the sigmoid sinus turns downward along its lateral margin. Opening the dura into superior and lateral leaves and releasing cisternal CSF lets the cerebellum settle beneath the tentorium, exposing CN V above the facial and vestibulocochlear complex (${link('atlas')}).</p>
  <h3>Compare the two decompression strategies</h3>
  <p>Use the technique toggle to compare two distinct vascular relationships along the same right trigeminal root. In the inferior AICA branch, short perforating branches limit arterial mobility, so a compact PTFE pledget maintains separation after arachnoid release. In the superior SCA branch, a mobile arterial loop is elevated and suspended beneath the tentorium with a PTFE sling so no implant touches the nerve. The comparison video illustrates a separate right-sided patient with combined arterial and venous compression (${link('technique')}; ${link('video')}).</p>
  <h3>Connect closure to the postoperative exam</h3>
  <p>Trace how mastoid air-cell sealing, watertight dural repair, bony reconstruction, and layered muscular, fascial, and scalp closure each protect against CSF leakage. Before finishing the guide, connect those layers to your bedside exam: check trigeminal sensation, corneal reflex, facial symmetry, ipsilateral hearing, and any clear wound or nasal drainage (${link('outcome')}).</p>
</article>
<article class="clinical-overview" data-resident="senior">
  <h2>Right Trigeminal MVD Planning and Board Review</h2>
  <p>Work backward from the neurovascular conflict. Define which surface of right CN V is deformed, what arterial branches or bridging veins constrain mobilization, and what finding would make you modify the exposure or reconstruction. Retrosigmoid MVD rewards precise corner bone work and sharp arachnoid dissection over mechanical retraction.</p>
  <h3>Defend the indication and imaging</h3>
  <p>Confirm classical unilateral paroxysmal trigeminal neuralgia with documented medication failure or intolerable adverse effects before recommending surgery (${link('selection')}). On thin-slice T2 and angiographic MRI, distinguish simple abutment from focal indentation, displacement, or atrophy of the root, and screen for secondary cerebellopontine angle tumors or demyelinating disease. Preoperatively note sinus dominance, transverse–sigmoid junction height, and mastoid air-cell pneumatization so closure planning begins before skin incision.</p>
  <h3>Tailor the exposure and choose the reconstruction</h3>
  <p>Skeletonizing the inferior transverse and posterior sigmoid margins creates a high supracerebellar corridor that replaces fixed cerebellar retraction (${link('atlas')}). After sharp arachnoid release and full circumferential inspection from the pons to the porus trigeminus, choose transposition versus interposition based on arterial excursion, perforator length, and venous anatomy (${link('technique')}). Avoid oversized pledgets that transmit pulsation, and inspect the elevated loop after withdrawing instruments to rule out kinking or a second hidden offender (${link('video')}).</p>
  <h3>Localize complications by operative phase</h3>
  <p>Brisk bony bleeding during subperiosteal elevation points to a mastoid emissary vein, whereas inner-table bleeding warns of sinus proximity. Postoperative ipsilateral hearing loss implicates lateral cerebellar traction on CN VIII, while delayed cerebellar edema or hemorrhagic infarction raises concern for superior petrosal venous sacrifice. Clear rhinorrhea despite an intact scalp incision points to an unsealed mastoid air cell communicating through the middle ear and Eustachian tube, whereas late pain recurrence reflects missed secondary conflict, implant migration, or granuloma (${link('outcome')}).</p>
  <h3>Practice a case defense</h3>
  <p>Present the MRI and baseline cranial nerve exam, justify the high retrosigmoid corridor and your choice of pledget interposition versus subtentorial sling transposition, and state the three endpoints you verify before closing. Be prepared to outline your contingency for persistent cerebellar fullness, a tethered perforator, an additional venous conflict, or postoperative CSF rhinorrhea.</p>
</article>`;
}
