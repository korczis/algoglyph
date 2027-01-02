// Derived by scripts/contract.mjs (npm run contract): every src/contract/<id>.mjs, in code-unit order.
// Never edited; a stale copy is refused (rule project.algorithm-contract).
import * as m_ach_matrix from './ach-matrix.mjs';
import * as m_additive_congruential from './additive-congruential.mjs';
import * as m_adsb_cpr from './adsb-cpr.mjs';
import * as m_alias_method from './alias-method.mjs';
import * as m_allpass_filter from './allpass-filter.mjs';
import * as m_allpass_phaser from './allpass-phaser.mjs';
import * as m_am_envelope_detector from './am-envelope-detector.mjs';
import * as m_articulation_points from './articulation-points.mjs';
import * as m_avl_tree_sort from './avl-tree-sort.mjs';
import * as m_bayes_update from './bayes-update.mjs';
import * as m_bellman_ford from './bellman-ford.mjs';
import * as m_bilinear_transform from './bilinear-transform.mjs';
import * as m_bin_packing from './bin-packing.mjs';
import * as m_binary_insertion_sort from './binary-insertion-sort.mjs';
import * as m_binary_search from './binary-search.mjs';
import * as m_bipartite_matching from './bipartite-matching.mjs';
import * as m_breadth_first_search from './breadth-first-search.mjs';
import * as m_bridges from './bridges.mjs';
import * as m_bubble_sort from './bubble-sort.mjs';
import * as m_butterworth_filter from './butterworth-filter.mjs';
import * as m_cartesian_tree_sort from './cartesian-tree-sort.mjs';
import * as m_ccw_intersection from './ccw-intersection.mjs';
import * as m_chebyshev_filter from './chebyshev-filter.mjs';
import * as m_cic_decimator from './cic-decimator.mjs';
import * as m_circle_sort from './circle-sort.mjs';
import * as m_civil_days from './civil-days.mjs';
import * as m_comb_filter from './comb-filter.mjs';
import * as m_comb_sort from './comb-sort.mjs';
import * as m_connected_components from './connected-components.mjs';
import * as m_counting_sort from './counting-sort.mjs';
import * as m_critical_path from './critical-path.mjs';
import * as m_cycle_sort from './cycle-sort.mjs';
import * as m_dag_path_labels from './dag-path-labels.mjs';
import * as m_dag_shortest_paths from './dag-shortest-paths.mjs';
import * as m_damerau_levenshtein from './damerau-levenshtein.mjs';
import * as m_de_emphasis from './de-emphasis.mjs';
import * as m_depth_first_search from './depth-first-search.mjs';
import * as m_digital_pll from './digital-pll.mjs';
import * as m_dijkstra from './dijkstra.mjs';
import * as m_direct_digital_synthesis from './direct-digital-synthesis.mjs';
import * as m_direction_optimizing_bfs from './direction-optimizing-bfs.mjs';
import * as m_dominator_tree from './dominator-tree.mjs';
import * as m_double_selection_sort from './double-selection-sort.mjs';
import * as m_dynamic_range_compressor from './dynamic-range-compressor.mjs';
import * as m_dynamic_time_warping from './dynamic-time-warping.mjs';
import * as m_euclid_gcd from './euclid-gcd.mjs';
import * as m_euler_tour from './euler-tour.mjs';
import * as m_evenly_spaced_lines from './evenly-spaced-lines.mjs';
import * as m_exchange_sort from './exchange-sort.mjs';
import * as m_farrow_interpolator from './farrow-interpolator.mjs';
import * as m_fibonacci_sphere from './fibonacci-sphere.mjs';
import * as m_flanger_chorus from './flanger-chorus.mjs';
import * as m_floyd_warshall from './floyd-warshall.mjs';
import * as m_foucault_pendulum from './foucault-pendulum.mjs';
import * as m_geofence_margin from './geofence-margin.mjs';
import * as m_gibbs_sampling from './gibbs-sampling.mjs';
import * as m_gift_wrapping from './gift-wrapping.mjs';
import * as m_gnome_sort from './gnome-sort.mjs';
import * as m_goertzel_algorithm from './goertzel-algorithm.mjs';
import * as m_graham_scan from './graham-scan.mjs';
import * as m_halfband_decimation from './halfband-decimation.mjs';
import * as m_hamilton_path from './hamilton-path.mjs';
import * as m_heapsort from './heapsort.mjs';
import * as m_horner_evaluation from './horner-evaluation.mjs';
import * as m_huffman_coding from './huffman-coding.mjs';
import * as m_importance_sampling from './importance-sampling.mjs';
import * as m_insertion_sort from './insertion-sort.mjs';
import * as m_interval_cover from './interval-cover.mjs';
import * as m_inverse_transform_sampling from './inverse-transform-sampling.mjs';
import * as m_kahn_waves from './kahn-waves.mjs';
import * as m_karatsuba from './karatsuba.mjs';
import * as m_kepler_orbits from './kepler-orbits.mjs';
import * as m_knuth_morris_pratt from './knuth-morris-pratt.mjs';
import * as m_kosaraju_scc from './kosaraju-scc.mjs';
import * as m_library_sort from './library-sort.mjs';
import * as m_linear_congruential from './linear-congruential.mjs';
import * as m_lms_adaptive_filter from './lms-adaptive-filter.mjs';
import * as m_longest_common_subsequence from './longest-common-subsequence.mjs';
import * as m_matched_filter from './matched-filter.mjs';
import * as m_merkle_tree from './merkle-tree.mjs';
import * as m_metropolis_hastings from './metropolis-hastings.mjs';
import * as m_modulation_and_demodulation from './modulation-and-demodulation.mjs';
import * as m_moog_ladder_filter from './moog-ladder-filter.mjs';
import * as m_n_queens from './n-queens.mjs';
import * as m_nlms_adaptive_filter from './nlms-adaptive-filter.mjs';
import * as m_odd_even_sort from './odd-even-sort.mjs';
import * as m_one_euro_filter from './one-euro-filter.mjs';
import * as m_overlap_add_convolution from './overlap-add-convolution.mjs';
import * as m_ownership_cycles from './ownership-cycles.mjs';
import * as m_pair_insertion_sort from './pair-insertion-sort.mjs';
import * as m_path_compression from './path-compression.mjs';
import * as m_pcg_random from './pcg-random.mjs';
import * as m_plucker_coordinates from './plucker-coordinates.mjs';
import * as m_point_in_polygon from './point-in-polygon.mjs';
import * as m_poisson_grid from './poisson-grid.mjs';
import * as m_polyphase_resampler from './polyphase-resampler.mjs';
import * as m_quick_find from './quick-find.mjs';
import * as m_quick_union from './quick-union.mjs';
import * as m_quicksort from './quicksort.mjs';
import * as m_rabin_karp from './rabin-karp.mjs';
import * as m_raised_cosine_pulse_shaping from './raised-cosine-pulse-shaping.mjs';
import * as m_ray_casting_bvh from './ray-casting-bvh.mjs';
import * as m_rds_block_sync from './rds-block-sync.mjs';
import * as m_rejection_sampling from './rejection-sampling.mjs';
import * as m_roots_and_logarithms from './roots-and-logarithms.mjs';
import * as m_running_median_filter from './running-median-filter.mjs';
import * as m_savitzky_golay from './savitzky-golay.mjs';
import * as m_schroeder_reverb from './schroeder-reverb.mjs';
import * as m_selection_sort from './selection-sort.mjs';
import * as m_selection from './selection.mjs';
import * as m_shaker_sort from './shaker-sort.mjs';
import * as m_shellsort_knuth from './shellsort-knuth.mjs';
import * as m_shellsort_sedgewick from './shellsort-sedgewick.mjs';
import * as m_sieve_of_eratosthenes from './sieve-of-eratosthenes.mjs';
import * as m_simple_closed_path from './simple-closed-path.mjs';
import * as m_sort_tapestry from './sort-tapestry.mjs';
import * as m_spectral_subtraction from './spectral-subtraction.mjs';
import * as m_state_variable_filter from './state-variable-filter.mjs';
import * as m_stooge_sort from './stooge-sort.mjs';
import * as m_strassen from './strassen.mjs';
import * as m_tarjan_scc from './tarjan-scc.mjs';
import * as m_topological_sort from './topological-sort.mjs';
import * as m_tpdf_dither from './tpdf-dither.mjs';
import * as m_transitive_closure from './transitive-closure.mjs';
import * as m_two_way_insertion_sort from './two-way-insertion-sort.mjs';
import * as m_union_by_rank from './union-by-rank.mjs';
import * as m_union_find_entity_merge from './union-find-entity-merge.mjs';
import * as m_weighted_quick_union from './weighted-quick-union.mjs';
import * as m_welch_psd from './welch-psd.mjs';
import * as m_wiener_filter from './wiener-filter.mjs';
import * as m_zero_phase_filtfilt from './zero-phase-filtfilt.mjs';

export const MODULES = {
  'ach-matrix.mjs': m_ach_matrix,
  'additive-congruential.mjs': m_additive_congruential,
  'adsb-cpr.mjs': m_adsb_cpr,
  'alias-method.mjs': m_alias_method,
  'allpass-filter.mjs': m_allpass_filter,
  'allpass-phaser.mjs': m_allpass_phaser,
  'am-envelope-detector.mjs': m_am_envelope_detector,
  'articulation-points.mjs': m_articulation_points,
  'avl-tree-sort.mjs': m_avl_tree_sort,
  'bayes-update.mjs': m_bayes_update,
  'bellman-ford.mjs': m_bellman_ford,
  'bilinear-transform.mjs': m_bilinear_transform,
  'bin-packing.mjs': m_bin_packing,
  'binary-insertion-sort.mjs': m_binary_insertion_sort,
  'binary-search.mjs': m_binary_search,
  'bipartite-matching.mjs': m_bipartite_matching,
  'breadth-first-search.mjs': m_breadth_first_search,
  'bridges.mjs': m_bridges,
  'bubble-sort.mjs': m_bubble_sort,
  'butterworth-filter.mjs': m_butterworth_filter,
  'cartesian-tree-sort.mjs': m_cartesian_tree_sort,
  'ccw-intersection.mjs': m_ccw_intersection,
  'chebyshev-filter.mjs': m_chebyshev_filter,
  'cic-decimator.mjs': m_cic_decimator,
  'circle-sort.mjs': m_circle_sort,
  'civil-days.mjs': m_civil_days,
  'comb-filter.mjs': m_comb_filter,
  'comb-sort.mjs': m_comb_sort,
  'connected-components.mjs': m_connected_components,
  'counting-sort.mjs': m_counting_sort,
  'critical-path.mjs': m_critical_path,
  'cycle-sort.mjs': m_cycle_sort,
  'dag-path-labels.mjs': m_dag_path_labels,
  'dag-shortest-paths.mjs': m_dag_shortest_paths,
  'damerau-levenshtein.mjs': m_damerau_levenshtein,
  'de-emphasis.mjs': m_de_emphasis,
  'depth-first-search.mjs': m_depth_first_search,
  'digital-pll.mjs': m_digital_pll,
  'dijkstra.mjs': m_dijkstra,
  'direct-digital-synthesis.mjs': m_direct_digital_synthesis,
  'direction-optimizing-bfs.mjs': m_direction_optimizing_bfs,
  'dominator-tree.mjs': m_dominator_tree,
  'double-selection-sort.mjs': m_double_selection_sort,
  'dynamic-range-compressor.mjs': m_dynamic_range_compressor,
  'dynamic-time-warping.mjs': m_dynamic_time_warping,
  'euclid-gcd.mjs': m_euclid_gcd,
  'euler-tour.mjs': m_euler_tour,
  'evenly-spaced-lines.mjs': m_evenly_spaced_lines,
  'exchange-sort.mjs': m_exchange_sort,
  'farrow-interpolator.mjs': m_farrow_interpolator,
  'fibonacci-sphere.mjs': m_fibonacci_sphere,
  'flanger-chorus.mjs': m_flanger_chorus,
  'floyd-warshall.mjs': m_floyd_warshall,
  'foucault-pendulum.mjs': m_foucault_pendulum,
  'geofence-margin.mjs': m_geofence_margin,
  'gibbs-sampling.mjs': m_gibbs_sampling,
  'gift-wrapping.mjs': m_gift_wrapping,
  'gnome-sort.mjs': m_gnome_sort,
  'goertzel-algorithm.mjs': m_goertzel_algorithm,
  'graham-scan.mjs': m_graham_scan,
  'halfband-decimation.mjs': m_halfband_decimation,
  'hamilton-path.mjs': m_hamilton_path,
  'heapsort.mjs': m_heapsort,
  'horner-evaluation.mjs': m_horner_evaluation,
  'huffman-coding.mjs': m_huffman_coding,
  'importance-sampling.mjs': m_importance_sampling,
  'insertion-sort.mjs': m_insertion_sort,
  'interval-cover.mjs': m_interval_cover,
  'inverse-transform-sampling.mjs': m_inverse_transform_sampling,
  'kahn-waves.mjs': m_kahn_waves,
  'karatsuba.mjs': m_karatsuba,
  'kepler-orbits.mjs': m_kepler_orbits,
  'knuth-morris-pratt.mjs': m_knuth_morris_pratt,
  'kosaraju-scc.mjs': m_kosaraju_scc,
  'library-sort.mjs': m_library_sort,
  'linear-congruential.mjs': m_linear_congruential,
  'lms-adaptive-filter.mjs': m_lms_adaptive_filter,
  'longest-common-subsequence.mjs': m_longest_common_subsequence,
  'matched-filter.mjs': m_matched_filter,
  'merkle-tree.mjs': m_merkle_tree,
  'metropolis-hastings.mjs': m_metropolis_hastings,
  'modulation-and-demodulation.mjs': m_modulation_and_demodulation,
  'moog-ladder-filter.mjs': m_moog_ladder_filter,
  'n-queens.mjs': m_n_queens,
  'nlms-adaptive-filter.mjs': m_nlms_adaptive_filter,
  'odd-even-sort.mjs': m_odd_even_sort,
  'one-euro-filter.mjs': m_one_euro_filter,
  'overlap-add-convolution.mjs': m_overlap_add_convolution,
  'ownership-cycles.mjs': m_ownership_cycles,
  'pair-insertion-sort.mjs': m_pair_insertion_sort,
  'path-compression.mjs': m_path_compression,
  'pcg-random.mjs': m_pcg_random,
  'plucker-coordinates.mjs': m_plucker_coordinates,
  'point-in-polygon.mjs': m_point_in_polygon,
  'poisson-grid.mjs': m_poisson_grid,
  'polyphase-resampler.mjs': m_polyphase_resampler,
  'quick-find.mjs': m_quick_find,
  'quick-union.mjs': m_quick_union,
  'quicksort.mjs': m_quicksort,
  'rabin-karp.mjs': m_rabin_karp,
  'raised-cosine-pulse-shaping.mjs': m_raised_cosine_pulse_shaping,
  'ray-casting-bvh.mjs': m_ray_casting_bvh,
  'rds-block-sync.mjs': m_rds_block_sync,
  'rejection-sampling.mjs': m_rejection_sampling,
  'roots-and-logarithms.mjs': m_roots_and_logarithms,
  'running-median-filter.mjs': m_running_median_filter,
  'savitzky-golay.mjs': m_savitzky_golay,
  'schroeder-reverb.mjs': m_schroeder_reverb,
  'selection-sort.mjs': m_selection_sort,
  'selection.mjs': m_selection,
  'shaker-sort.mjs': m_shaker_sort,
  'shellsort-knuth.mjs': m_shellsort_knuth,
  'shellsort-sedgewick.mjs': m_shellsort_sedgewick,
  'sieve-of-eratosthenes.mjs': m_sieve_of_eratosthenes,
  'simple-closed-path.mjs': m_simple_closed_path,
  'sort-tapestry.mjs': m_sort_tapestry,
  'spectral-subtraction.mjs': m_spectral_subtraction,
  'state-variable-filter.mjs': m_state_variable_filter,
  'stooge-sort.mjs': m_stooge_sort,
  'strassen.mjs': m_strassen,
  'tarjan-scc.mjs': m_tarjan_scc,
  'topological-sort.mjs': m_topological_sort,
  'tpdf-dither.mjs': m_tpdf_dither,
  'transitive-closure.mjs': m_transitive_closure,
  'two-way-insertion-sort.mjs': m_two_way_insertion_sort,
  'union-by-rank.mjs': m_union_by_rank,
  'union-find-entity-merge.mjs': m_union_find_entity_merge,
  'weighted-quick-union.mjs': m_weighted_quick_union,
  'welch-psd.mjs': m_welch_psd,
  'wiener-filter.mjs': m_wiener_filter,
  'zero-phase-filtfilt.mjs': m_zero_phase_filtfilt,
};
