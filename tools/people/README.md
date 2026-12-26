# Building js/peopledata.js

The game never runs these scripts. They make `js/peopledata.js`, the bodies, faces, hair and clothes that `js/people.js` moves.

Source: MakeHuman base mesh, targets, skins, hair and clothes, released by the MakeHuman project under CC0 (public domain), read from the
data files of the npm package `ara3d-data` (`npm pack ara3d-data`, then unpack; only its `assets/` folder is used and none of its code).

    pip install numpy pillow scipy
    export MH_ASSETS=/path/to/package/assets
    mkdir -p tex
    for k in pilot haimouni yoshi; do python3 pack.py $k; done
    python3 export.py ../../js/peopledata.js
    python3 pack.py crew && python3 export.py - ../../js/crewdata.js   # the co-pilot, in a file of their own

- `people.py`: the shape of each face and body, and which clothes, shoes and hair they wear
- `pack.py`: colours of the clothes, patches on the flight suit, stubble and hairline
- `build.py`: which bone moves which part; `figs.py`, `body.py`, `pk.py`: reading the source files
- `export.py`: writes the compact file that the game reads

# Building js/gait.js

How the people walk and run is real motion capture: subject 16 of the Carnegie Mellon database (mocap.cs.cmu.edu; free to copy, change
and use in products, not to be sold as motion data), in the version that DeepMind fitted to one skeleton for `dm_control`.
`gait.py` averages several takes at five speeds into one stride each, moves them to our skeleton and works out when each foot is down.

    pip install numpy scipy h5py
    python3 gait.py cmu_2020_dfe3e9e0.h5 humanoid_CMU_V2020.xml ../../js/gait.js

Where the two input files come from is written at the top of `gait.py`. At run time `js/people.js` blends the five strides by speed, keeps
planted feet where they are, and adds looking, leaning, breathing and whatever the person is doing.
